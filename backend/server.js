const path = require("path");

const fs = require("fs");
const { randomUUID } = require("crypto");
const express = require("express");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const multer = require("multer");
const pool = require("./db");

const app = express();

// CORS is open to all origins. Auth uses a bearer token (no cookies), so
// credentials are not sent cross-origin.
app.use(cors({
    origin: true,
    methods: ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    exposedHeaders: ["Content-Disposition"],
    maxAge: 86400
}));

app.use(express.json());

const PORT = Number(process.env.PORT) || 5000;
const attachmentDirectory = path.join(
    __dirname,
    "private-uploads",
    "failure-attachments"
);
const MAX_ATTACHMENT_SIZE = 10 * 1024 * 1024;
const allowedAttachmentTypes = {
    ".jpg": { fileType: "JPG", mimeType: "image/jpeg" },
    ".jpeg": { fileType: "JPG", mimeType: "image/jpeg" },
    ".png": { fileType: "PNG", mimeType: "image/png" },
    ".webp": { fileType: "WEBP", mimeType: "image/webp" },
    ".pdf": { fileType: "PDF", mimeType: "application/pdf" }
};
const attachmentUpload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: MAX_ATTACHMENT_SIZE,
        files: 1
    },
    fileFilter: (req, file, callback) => {
        const extension = path.extname(file.originalname).toLowerCase();
        const allowedType = allowedAttachmentTypes[extension];

        if (!allowedType || file.mimetype !== allowedType.mimeType) {
            return callback(
                new Error("Only JPEG, PNG, WebP and PDF files are allowed")
            );
        }

        return callback(null, true);
    }
});

function requireExistingUser(req, res, next) {
    if (req.apiUserVerified) {
        return next();
    }

    pool.query(
        "SELECT user_id, is_active FROM smftrs.users WHERE user_id = $1",
        [req.authenticatedUserId]
    ).then((result) => {
        if (result.rows.length === 0) {
            return res.status(401).json({
                message: "The account associated with this login no longer exists"
            });
        }
        if (!result.rows[0].is_active) {
            return res.status(401).json({
                message: "This account is inactive"
            });
        }

        req.apiUserVerified = true;
        return next();
    }).catch((error) => {
        console.error("API user verification failed:", error);

        return res.status(500).json({
            message: "Unable to verify the logged-in user"
        });
    });
}

function validateFailureAttachmentCaseId(req, res, next) {
    const failureId = Number(req.params.failureId);
    if (!Number.isSafeInteger(failureId) || failureId <= 0) {
        return res.status(400).json({
            message: "A valid failure case ID is required"
        });
    }

    req.failureAttachmentCaseId = failureId;
    return next();
}

function handleAttachmentUpload(req, res, next) {
    attachmentUpload.single("file")(req, res, (error) => {
        if (!error) {
            return next();
        }

        if (error instanceof multer.MulterError) {
            const tooLarge = error.code === "LIMIT_FILE_SIZE";
            return res.status(tooLarge ? 413 : 400).json({
                message: tooLarge
                    ? "The attachment must be 10 MB or smaller"
                    : "Only one attachment can be uploaded at a time"
            });
        }

        return res.status(400).json({
            message: error.message || "The attachment could not be uploaded"
        });
    });
}

function hasValidAttachmentSignature(file, extension) {
    const buffer = file.buffer;
    if (extension === ".jpg" || extension === ".jpeg") {
        return buffer.length >= 3 &&
            buffer[0] === 0xff &&
            buffer[1] === 0xd8 &&
            buffer[2] === 0xff;
    }
    if (extension === ".png") {
        return buffer.length >= 8 &&
            buffer.subarray(0, 8).equals(
                Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
            );
    }
    if (extension === ".webp") {
        return buffer.length >= 12 &&
            buffer.toString("ascii", 0, 4) === "RIFF" &&
            buffer.toString("ascii", 8, 12) === "WEBP";
    }
    if (extension === ".pdf") {
        return buffer.length >= 5 &&
            buffer.toString("ascii", 0, 5) === "%PDF-";
    }
    return false;
}

function getStoredAttachmentPath(filePath) {
    if (
        typeof filePath !== "string" ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|jpeg|png|webp|pdf)$/i.test(filePath)
    ) {
        return null;
    }

    return path.join(attachmentDirectory, filePath);
}

function authenticateToken(req, res, next) {
    if (req.apiUserVerified) {
        return next();
    }

    const authorization = req.headers.authorization || "";
    const [scheme, token] = authorization.split(" ");

    if (scheme !== "Bearer" || !token) {
        return res.status(401).json({
            message: "A valid login token is required"
        });
    }

    if (!process.env.JWT_SECRET) {
        return res.status(500).json({
            message: "Authentication configuration is incomplete"
        });
    }

    try {
        const payload = jwt.verify(token, process.env.JWT_SECRET);
        const userId = Number(payload.userId);

        if (!Number.isSafeInteger(userId) || userId <= 0) {
            return res.status(401).json({
                message: "Login token does not contain a valid user"
            });
        }

        req.authenticatedUserId = userId;
        return next();
    } catch (error) {
        return res.status(401).json({
            message: "Login token is invalid or expired"
        });
    }
}

function authorizeRoles(...allowedRoleNames) {
    return async (req, res, next) => {
        try {
            const result = await pool.query(
                `SELECT r.role_name
                 FROM smftrs.users u
                 JOIN smftrs.roles r ON r.role_id = u.role_id
                 WHERE u.user_id = $1`,
                [req.authenticatedUserId]
            );

            if (result.rows.length === 0) {
                return res.status(401).json({
                    message: "The account associated with this login no longer exists"
                });
            }

            const roleName = result.rows[0].role_name;
            if (!allowedRoleNames.includes(roleName)) {
                return res.status(403).json({
                    message: "Your role is not permitted to perform this action"
                });
            }

            req.authenticatedRoleName = roleName;
            return next();
        } catch (error) {
            console.error("Role authorization failed:", error);

            return res.status(500).json({
                message: "Unable to verify the user's role"
            });
        }
    };
}

app.use("/api", (req, res, next) => {
    if (req.path === "/login") {
        return next();
    }

    return authenticateToken(req, res, () =>
        requireExistingUser(req, res, next)
    );
});

app.get("/", (req, res) => {
    res.send("Smart Meter Failure Tracking System Backend is Running");
});

app.get("/api/db-test", async (req, res) => {
    try {
        const result = await pool.query("SELECT NOW()");

        res.json({
            message: "Database connection successful",
            time: result.rows[0].now
        });
    } catch (error) {
        console.error("Database health check failed:", error);

        res.status(500).json({
            message: "Database connection failed"
        });
    }
});

app.get("/api/dashboard-summary", async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT
                COUNT(*)::int AS total_cases,
                COUNT(*) FILTER (WHERE current_status = 'Open')::int AS open_cases,
                COUNT(*) FILTER (WHERE current_status = 'Under Investigation')::int AS under_investigation_cases,
                COUNT(*) FILTER (WHERE current_status = 'Closed')::int AS closed_cases
             FROM smftrs.failure_cases`
        );

        res.json(result.rows[0]);
    } catch (error) {
        console.error("Dashboard summary query failed:", error);

        res.status(500).json({
            message: "Failed to fetch dashboard summary"
        });
    }
});

app.get(
    "/api/reports-summary",
    authenticateToken,
    requireExistingUser,
    async (req, res) => {
        try {
            const result = await pool.query(
                `WITH case_totals AS (
                    SELECT COUNT(*)::int AS total_cases
                    FROM smftrs.failure_cases
                ),
                status_breakdown AS (
                    SELECT
                        COALESCE(NULLIF(BTRIM(current_status), ''), 'Unspecified') AS label,
                        COUNT(*)::int AS case_count
                    FROM smftrs.failure_cases
                    GROUP BY COALESCE(NULLIF(BTRIM(current_status), ''), 'Unspecified')
                ),
                severity_breakdown AS (
                    SELECT
                        COALESCE(NULLIF(BTRIM(severity), ''), 'Unspecified') AS label,
                        COUNT(*)::int AS case_count
                    FROM smftrs.failure_cases
                    GROUP BY COALESCE(NULLIF(BTRIM(severity), ''), 'Unspecified')
                ),
                category_breakdown AS (
                    SELECT
                        COALESCE(fc.failure_category_name, 'Uncategorized') AS label,
                        COUNT(c.failure_id)::int AS case_count
                    FROM smftrs.failure_cases c
                    LEFT JOIN smftrs.failure_categories fc
                        ON fc.failure_category_id = c.failure_category_id
                    GROUP BY COALESCE(fc.failure_category_name, 'Uncategorized')
                ),
                monthly_trend AS (
                    SELECT
                        months.month_start,
                        COUNT(c.failure_id)::int AS case_count
                    FROM generate_series(
                        date_trunc('month', CURRENT_DATE) - INTERVAL '5 months',
                        date_trunc('month', CURRENT_DATE),
                        INTERVAL '1 month'
                    ) AS months(month_start)
                    LEFT JOIN smftrs.failure_cases c
                        ON c.failure_date >= months.month_start
                       AND c.failure_date < months.month_start + INTERVAL '1 month'
                    GROUP BY months.month_start
                ),
                workflow_coverage AS (
                    SELECT 'QA Inspection'::text AS label,
                           COUNT(DISTINCT failure_id)::int AS case_count
                    FROM smftrs.qa_inspections
                    UNION ALL
                    SELECT 'R&D Analysis',
                           COUNT(DISTINCT failure_id)::int
                    FROM smftrs.rd_analyses
                    UNION ALL
                    SELECT 'Root Cause',
                           COUNT(DISTINCT failure_id)::int
                    FROM smftrs.root_causes
                )
                SELECT
                    (SELECT total_cases FROM case_totals) AS total_cases,
                    COALESCE(
                        (SELECT json_agg(
                            json_build_object('label', label, 'count', case_count)
                            ORDER BY label
                        ) FROM status_breakdown),
                        '[]'::json
                    ) AS status_breakdown,
                    COALESCE(
                        (SELECT json_agg(
                            json_build_object('label', label, 'count', case_count)
                            ORDER BY label
                        ) FROM severity_breakdown),
                        '[]'::json
                    ) AS severity_breakdown,
                    COALESCE(
                        (SELECT json_agg(
                            json_build_object('label', label, 'count', case_count)
                            ORDER BY case_count DESC, label
                        ) FROM category_breakdown),
                        '[]'::json
                    ) AS category_breakdown,
                    COALESCE(
                        (SELECT json_agg(
                            json_build_object(
                                'month', to_char(month_start, 'YYYY-MM'),
                                'count', case_count
                            )
                            ORDER BY month_start
                        ) FROM monthly_trend),
                        '[]'::json
                    ) AS monthly_trend,
                    COALESCE(
                        (SELECT json_agg(
                            json_build_object('label', label, 'count', case_count)
                            ORDER BY label
                        ) FROM workflow_coverage),
                        '[]'::json
                    ) AS workflow_coverage`
            );

            return res.json(result.rows[0]);
        } catch (error) {
            console.error("Reports summary query failed:", error);

            return res.status(500).json({
                message: "Failed to fetch failure reports summary"
            });
        }
    }
);

function escapePdfText(value) {
    return String(value ?? "")
        .replace(/[^\x20-\x7E]/g, "?")
        .replace(/([\\()])/g, "\\$1");
}

function generateSimplePdf(title, lines) {
    const pageLines = 46;
    const pages = [];
    const wrappedLines = lines.flatMap((line) => {
        const words = String(line).split(/\s+/);
        const result = [];
        let currentLine = "";
        for (const word of words) {
            if (currentLine && `${currentLine} ${word}`.length > 88) {
                result.push(currentLine);
                currentLine = word;
            } else {
                currentLine = currentLine ? `${currentLine} ${word}` : word;
            }
        }
        if (currentLine) {
            result.push(currentLine);
        }
        return result.length > 0 ? result : [""];
    });
    for (let start = 0; start < wrappedLines.length; start += pageLines) {
        pages.push(wrappedLines.slice(start, start + pageLines));
    }
    if (pages.length === 0) {
        pages.push([]);
    }

    const objects = [];
    const pageObjectIds = [];
    const fontObjectId = 1;
    objects[fontObjectId] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>";

    pages.forEach((pageLinesForPage, pageIndex) => {
        const contentLines = [
            "BT",
            "/F1 11 Tf",
            "50 790 Td",
            `(${escapePdfText(pageIndex === 0 ? title : `${title} - continued`)}) Tj`,
            "0 -24 Td",
            "/F1 8 Tf"
        ];
        pageLinesForPage.forEach((line) => {
            contentLines.push(`(${escapePdfText(line)}) Tj`);
            contentLines.push("0 -12 Td");
        });
        contentLines.push("ET");

        const stream = contentLines.join("\n");
        const contentObjectId = fontObjectId + 2 + pageIndex * 2;
        const pageObjectId = fontObjectId + 3 + pageIndex * 2;
        pageObjectIds.push(pageObjectId);

        objects[contentObjectId] =
            `<< /Length ${Buffer.byteLength(stream, "ascii")} >>\nstream\n${stream}\nendstream`;
        objects[pageObjectId] =
            `<< /Type /Page /Parent 999 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${fontObjectId} 0 R >> >> /Contents ${contentObjectId} 0 R >>`;
    });

    const objectCount = Math.max(...objects.keys()) + 1;
    objects[2] = "<< /Type /Catalog /Pages 999 0 R >>";
    objects[999] =
        `<< /Type /Pages /Kids [${pageObjectIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageObjectIds.length} >>`;

    let pdf = "%PDF-1.4\n";
    const offsets = [0];
    for (let objectId = 1; objectId < objectCount; objectId++) {
        offsets[objectId] = Buffer.byteLength(pdf, "ascii");
        pdf += `${objectId} 0 obj\n${objects[objectId] || "null"}\nendobj\n`;
    }
    const xrefOffset = Buffer.byteLength(pdf, "ascii");
    pdf += `xref\n0 ${objectCount}\n`;
    pdf += "0000000000 65535 f \n";
    for (let objectId = 1; objectId < objectCount; objectId++) {
        pdf += `${String(offsets[objectId]).padStart(10, "0")} 00000 n \n`;
    }
    pdf += `trailer\n<< /Size ${objectCount} /Root 2 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

    return Buffer.from(pdf, "ascii");
}

async function queryDetailedReports(pool) {
    const result = await pool.query(
        `SELECT
            fc.failure_case_no,
            fc.failure_id,
            fc.failure_date,
            fc.reported_date,
            fc.current_status,
            fc.severity,
            fc.field_location,
            fc.description,
            fc.smart_app_data_downloaded,
            fc.meter_condition,
            fc.meter_connection_condition,
            m.meter_serial_no,
            m.meter_type,
            m.meter_category,
            m.firmware_version,
            m.utility,
            m.location AS meter_location,
            m.package_no,
            m.project_code,
            cat.failure_category_name,
            ft.failure_type_name,
            reporter.name AS reported_by,
            assignee.name AS assigned_to,
            (SELECT json_agg(json_build_object(
                'inspection_date', qi.inspection_date,
                'qa_result', qi.qa_result,
                'observations', qi.observations,
                'remarks', qi.remarks,
                'inspected_by', inspector.name,
                'physical_condition', qi.physical_condition,
                'wiring_condition', qi.wiring_condition,
                'power_supply_status', qi.power_supply_status,
                'hes_bcs_finding', qi.hes_bcs_finding
             ) ORDER BY qi.inspection_date DESC NULLS LAST)
             FROM smftrs.qa_inspections qi
             LEFT JOIN smftrs.users inspector
                ON inspector.user_id = qi.inspected_by
             WHERE qi.failure_id = fc.failure_id) AS qa_findings,
            (SELECT json_agg(json_build_object(
                'analysis_date', rd.analysis_date,
                'analysed_by', analyst.name,
                'analysis_result', rd.analysis_result,
                'technical_observation', rd.technical_observation,
                'log_analysis', rd.log_analysis,
                'firmware_analysis', rd.firmware_analysis,
                'recommendation', rd.recommendation,
                'root_cause', rd.root_cause,
                'corrective_action', rd.corrective_action,
                'preventive_action', rd.preventive_action
             ) ORDER BY rd.analysis_date DESC NULLS LAST)
             FROM smftrs.rd_analyses rd
             LEFT JOIN smftrs.users analyst
                ON analyst.user_id = rd.analysed_by
             WHERE rd.failure_id = fc.failure_id) AS rd_findings,
            (SELECT json_agg(json_build_object(
                'root_cause_category', rc.root_cause_category,
                'root_cause_description', rc.root_cause_description,
                'corrective_action', rc.corrective_action,
                'preventive_action', rc.preventive_action,
                'identified_date', rc.identified_date
             ) ORDER BY rc.identified_date DESC NULLS LAST)
             FROM smftrs.root_causes rc
             WHERE rc.failure_id = fc.failure_id) AS root_cause_findings,
            (SELECT json_agg(json_build_object(
                'status', h.status,
                'new_status', h.new_status,
                'changed_by', changer.name,
                'changed_at', h.changed_at,
                'remarks', h.remarks
             ) ORDER BY h.changed_at DESC NULLS LAST, h.status_history_id DESC)
             FROM smftrs.failure_status_history h
             LEFT JOIN smftrs.users changer
                ON changer.user_id = h.changed_by
             WHERE h.failure_id = fc.failure_id) AS status_history
         FROM smftrs.failure_cases fc
         LEFT JOIN smftrs.meters m ON m.meter_id::text = fc.meter_id
         LEFT JOIN smftrs.failure_categories cat
            ON cat.failure_category_id = fc.failure_category_id
         LEFT JOIN smftrs.failure_types ft
            ON ft.failure_type_id = fc.failure_type_id
         LEFT JOIN smftrs.users reporter ON reporter.user_id = fc.reported_by
         LEFT JOIN smftrs.users assignee ON assignee.user_id = fc.assigned_to
         ORDER BY fc.failure_id DESC`
    );
    return result.rows;
}

app.get(
    "/api/reports/cases",
    authenticateToken,
    requireExistingUser,
    async (req, res) => {
        try {
            const rows = await queryDetailedReports(pool);
            return res.json({
                total_cases: rows.length,
                cases: rows
            });
        } catch (error) {
            console.error("Failed to fetch detailed failure reports:", error);
            return res.status(500).json({
                message: "Failed to fetch detailed failure reports"
            });
        }
    }
);

app.get(
    "/api/reports/export",
    authenticateToken,
    requireExistingUser,
    async (req, res) => {
        try {
            const format = String(req.query.format || "").toLowerCase();
            if (!["csv", "pdf"].includes(format)) {
                return res.status(400).json({
                    message: "Export format must be csv or pdf"
                });
            }

            const rows = await queryDetailedReports(pool);
            if (format === "csv") {
                const headers = [
                    "Case Number", "Status", "Failure Date", "Meter Serial",
                    "Meter Type", "Meter Category", "Firmware Version",
                    "Utility", "Meter Location", "Package", "Project",
                    "Category", "Failure Type", "Severity", "Field Location",
                    "Description", "Reported Date", "Reported By", "Assigned To",
                    "Smart App Downloaded", "Meter Condition",
                    "Meter Connection Condition", "QA Findings",
                    "R&D Findings", "Root Cause Findings", "Status History"
                ];
                const csvCell = (value) => {
                    const text =
                        value == null
                            ? ""
                            : typeof value === "object"
                                ? JSON.stringify(value)
                                : String(value);
                    return `"${text.replace(/"/g, '""').replace(/\r?\n/g, " ")}"`;
                };
                const csvRows = rows.map((row) => [
                    row.failure_case_no, row.current_status, row.failure_date,
                    row.meter_serial_no, row.meter_type, row.meter_category,
                    row.firmware_version, row.utility, row.meter_location,
                    row.package_no, row.project_code, row.failure_category_name,
                    row.failure_type_name, row.severity, row.field_location,
                    row.description, row.reported_date, row.reported_by,
                    row.assigned_to,
                    row.smart_app_data_downloaded, row.meter_condition,
                    row.meter_connection_condition, row.qa_findings,
                    row.rd_findings, row.root_cause_findings, row.status_history
                ].map(csvCell).join(","));
                const csv = "\uFEFF" + headers.map(csvCell).join(",") + "\r\n" +
                    csvRows.join("\r\n");
                res.setHeader("Content-Type", "text/csv; charset=utf-8");
                res.setHeader(
                    "Content-Disposition",
                    'attachment; filename="smart-meter-failure-report.csv"'
                );
                return res.send(csv);
            }

            const lines = [
                "Smart Meter Field Failure Reporting and Tracking System",
                `Generated: ${new Date().toISOString()}`,
                `Total failure cases: ${rows.length}`,
                ""
            ];
            rows.forEach((row) => {
                lines.push(`Case: ${row.failure_case_no || row.failure_id}`);
                lines.push(`Status: ${row.current_status || "Unspecified"} | Severity: ${row.severity || "Unspecified"}`);
                lines.push(`Meter: ${row.meter_serial_no || "Not recorded"} | Category: ${row.failure_category_name || "Unspecified"}`);
                lines.push(`Meter type/category/firmware: ${row.meter_type || "Not recorded"} / ${row.meter_category || "Not recorded"} / ${row.firmware_version || "Not recorded"}`);
                lines.push(`Utility/location/package/project: ${row.utility || "Not recorded"} / ${row.meter_location || row.field_location || "Not recorded"} / ${row.package_no || "Not recorded"} / ${row.project_code || "Not recorded"}`);
                lines.push(`Failure type: ${row.failure_type_name || "Unspecified"} | Failure date: ${row.failure_date ? new Date(row.failure_date).toISOString().slice(0, 10) : "Not recorded"}`);
                lines.push(`Field location: ${row.field_location || "Not recorded"}`);
                lines.push(`Description: ${row.description || "Not recorded"}`);
                lines.push(`Reported date: ${row.reported_date ? new Date(row.reported_date).toISOString().slice(0, 10) : "Not recorded"} | Reported by: ${row.reported_by || "Not recorded"} | Assigned to: ${row.assigned_to || "Not assigned"}`);
                lines.push(`Meter condition: ${row.meter_condition || "Not recorded"} | Connection: ${row.meter_connection_condition || "Not recorded"}`);
                lines.push(`Smart-app data downloaded: ${row.smart_app_data_downloaded == null ? "Not recorded" : row.smart_app_data_downloaded ? "Yes" : "No"}`);
                const qa = Array.isArray(row.qa_findings) ? row.qa_findings : [];
                qa.forEach((item, index) => lines.push(
                    `QA ${index + 1} (${item.inspected_by || "Unknown"}): ${item.qa_result || "No result"} | Physical: ${item.physical_condition || "Not recorded"} | Wiring: ${item.wiring_condition || "Not recorded"} | Power: ${item.power_supply_status || "Not recorded"} | HES/BCS: ${item.hes_bcs_finding || "Not recorded"} | Observations: ${item.observations || "Not recorded"} | Remarks: ${item.remarks || "Not recorded"}`
                ));
                if (qa.length === 0) lines.push("QA findings: Not recorded");
                const rd = Array.isArray(row.rd_findings) ? row.rd_findings : [];
                rd.forEach((item, index) => lines.push(
                    `R&D ${index + 1} (${item.analysed_by || "Unknown"}): ${item.analysis_result || "No result"} | Date: ${item.analysis_date || "Not recorded"} | Technical: ${item.technical_observation || "Not recorded"} | Logs: ${item.log_analysis || "Not recorded"} | Firmware: ${item.firmware_analysis || "Not recorded"} | Root cause: ${item.root_cause || "Not recorded"} | Recommendation: ${item.recommendation || "Not recorded"} | Corrective: ${item.corrective_action || "Not recorded"} | Preventive: ${item.preventive_action || "Not recorded"}`
                ));
                if (rd.length === 0) lines.push("R&D findings: Not recorded");
                const roots = Array.isArray(row.root_cause_findings) ? row.root_cause_findings : [];
                roots.forEach((item, index) => lines.push(
                    `Root cause ${index + 1} (${item.root_cause_category || "Unspecified"}): ${item.root_cause_description || "Not recorded"} | Corrective: ${item.corrective_action || "Not recorded"} | Preventive: ${item.preventive_action || "Not recorded"}`
                ));
                if (roots.length === 0) lines.push("Root-cause record: Not recorded");
                const history = Array.isArray(row.status_history) ? row.status_history : [];
                history.forEach((item, index) => lines.push(
                    `Status history ${index + 1}: ${item.status || "Unknown"} -> ${item.new_status || item.status || "Unknown"} | ${item.changed_by || "Unknown"} | ${item.changed_at || "Unknown"} | ${item.remarks || "No remarks"}`
                ));
                lines.push("");
            });

            const pdf = generateSimplePdf("Smart Meter Failure Analysis Report", lines);
            res.setHeader("Content-Type", "application/pdf");
            res.setHeader(
                "Content-Disposition",
                'attachment; filename="smart-meter-failure-report.pdf"'
            );
            return res.send(pdf);
        } catch (error) {
            console.error("Failed to export failure report:", error);
            return res.status(500).json({
                message: "Failed to export the failure report"
            });
        }
    }
);

const MANAGED_ROLE_NAMES = [
    "Admin",
    "Field Executive",
    "QA/QC",
    "R&D"
];

function isValidPassword(password) {
    return typeof password === "string" &&
        password.length >= 12 &&
        password.length <= 128 &&
        /[a-z]/.test(password) &&
        /[A-Z]/.test(password) &&
        /\d/.test(password) &&
        /[^A-Za-z0-9]/.test(password);
}

app.get(
    "/api/admin/users",
    authenticateToken,
    requireExistingUser,
    authorizeRoles("Admin"),
    async (req, res) => {
        try {
            const [users, roles, audit] = await Promise.all([
                pool.query(
                    `SELECT u.user_id, u.name, u.email, u.role_id, r.role_name,
                            u.is_active, u.created_at
                     FROM smftrs.users u
                     JOIN smftrs.roles r ON r.role_id = u.role_id
                     ORDER BY u.user_id`
                ),
                pool.query(
                    `SELECT role_id, role_name
                     FROM smftrs.roles
                     WHERE role_name = ANY($1::text[])
                     ORDER BY role_name`,
                    [MANAGED_ROLE_NAMES]
                ),
                pool.query(
                    `SELECT audit_id, actor_user_id, target_user_id, action, created_at
                     FROM smftrs.user_management_audit
                     ORDER BY created_at DESC, audit_id DESC
                     LIMIT 100`
                )
            ]);

            return res.json({
                users: users.rows,
                roles: roles.rows,
                audit: audit.rows
            });
        } catch (error) {
            console.error("Failed to fetch admin user management data:", error);

            return res.status(500).json({
                message: "Failed to fetch user management data"
            });
        }
    }
);

app.post(
    "/api/admin/users",
    authenticateToken,
    requireExistingUser,
    authorizeRoles("Admin"),
    async (req, res) => {
        const { user_id, name, email, role_id, password } = req.body;
        const userId = Number(user_id);
        const roleId = Number(role_id);
        const normalizedName = typeof name === "string" ? name.trim() : "";
        const normalizedEmail =
            typeof email === "string" ? email.trim().toLowerCase() : "";

        if (
            !Number.isSafeInteger(userId) ||
            userId <= 0 ||
            normalizedName.length === 0 ||
            normalizedName.length > 100 ||
            normalizedEmail.length === 0 ||
            normalizedEmail.length > 250 ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) ||
            !Number.isSafeInteger(roleId) ||
            roleId <= 0 ||
            !isValidPassword(password)
        ) {
            return res.status(400).json({
                message: "Enter a positive Employee ID, name (up to 100 characters), valid email, permitted role and password (12–128 characters with upper/lowercase letters, a number and a symbol)"
            });
        }

        const client = await pool.connect();
        try {
            await client.query("BEGIN");
            await client.query(
                "SELECT pg_advisory_xact_lock(hashtext('smftrs.users.user_id'))"
            );

            const duplicate = await client.query(
                `SELECT user_id
                 FROM smftrs.users
                 WHERE user_id = $1 OR LOWER(email) = LOWER($2)
                 LIMIT 1`,
                [userId, normalizedEmail]
            );
            if (duplicate.rows.length > 0) {
                await client.query("ROLLBACK");
                return res.status(409).json({
                    message: "Employee ID or email address is already registered"
                });
            }

            const roleResult = await client.query(
                `SELECT role_id, role_name
                 FROM smftrs.roles
                 WHERE role_id = $1
                   AND role_name = ANY($2::text[])`,
                [roleId, MANAGED_ROLE_NAMES]
            );
            if (roleResult.rows.length === 0) {
                await client.query("ROLLBACK");
                return res.status(400).json({
                    message: "Select one of the permitted existing roles"
                });
            }

            const passwordHash = await bcrypt.hash(password, 12);
            const result = await client.query(
                `INSERT INTO smftrs.users (
                    user_id, name, email, role_id, password_hash, is_active
                 )
                 VALUES ($1, $2, $3, $4, $5, true)
                 RETURNING user_id, name, email, role_id, is_active, created_at`,
                [userId, normalizedName, normalizedEmail, roleId, passwordHash]
            );
            await client.query(
                `INSERT INTO smftrs.user_management_audit
                    (actor_user_id, target_user_id, action)
                 VALUES ($1, $2, 'user_created')`,
                [req.authenticatedUserId, userId]
            );
            await client.query(
                `SELECT setval(
                    pg_get_serial_sequence('smftrs.users', 'user_id'),
                    GREATEST(
                        (SELECT COALESCE(MAX(user_id), 1) FROM smftrs.users),
                        (SELECT last_value FROM smftrs.users_user_id_seq)
                    ),
                    true
                )`
            );
            await client.query("COMMIT");

            return res.status(201).json({
                message: "User created successfully",
                user: { ...result.rows[0], role_name: roleResult.rows[0].role_name }
            });
        } catch (error) {
            await client.query("ROLLBACK");
            if (error.code === "23505") {
                return res.status(409).json({
                    message: "Employee ID or email address is already registered"
                });
            }

            console.error("Failed to create managed user:", error);
            return res.status(500).json({
                message: "Failed to create user"
            });
        } finally {
            client.release();
        }
    }
);

app.patch(
    "/api/admin/users/:userId/status",
    authenticateToken,
    requireExistingUser,
    authorizeRoles("Admin"),
    async (req, res) => {
        const userId = Number(req.params.userId);
        const { is_active: isActive } = req.body;
        if (!Number.isSafeInteger(userId) || userId <= 0 ||
            typeof isActive !== "boolean") {
            return res.status(400).json({
                message: "A valid Employee ID and active/inactive value are required"
            });
        }
        if (!isActive && userId === req.authenticatedUserId) {
            return res.status(400).json({
                message: "You cannot deactivate your own account"
            });
        }

        const client = await pool.connect();
        try {
            await client.query("BEGIN");
            const target = await client.query(
                `SELECT u.user_id, r.role_name
                 FROM smftrs.users u
                 JOIN smftrs.roles r ON r.role_id = u.role_id
                 WHERE u.user_id = $1
                 FOR UPDATE OF u`,
                [userId]
            );
            if (target.rows.length === 0) {
                await client.query("ROLLBACK");
                return res.status(404).json({ message: "User not found" });
            }

            if (!isActive && target.rows[0].role_name === "Admin") {
                const activeAdmins = await client.query(
                    `SELECT COUNT(*)::int AS count
                     FROM smftrs.users u
                     JOIN smftrs.roles r ON r.role_id = u.role_id
                     WHERE r.role_name = 'Admin' AND u.is_active = true`
                );
                if (activeAdmins.rows[0].count <= 1) {
                    await client.query("ROLLBACK");
                    return res.status(409).json({
                        message: "The last active Admin account cannot be deactivated"
                    });
                }
            }

            const updated = await client.query(
                `UPDATE smftrs.users
                 SET is_active = $2
                 WHERE user_id = $1
                 RETURNING user_id, name, email, role_id, is_active, created_at`,
                [userId, isActive]
            );
            await client.query(
                `INSERT INTO smftrs.user_management_audit
                    (actor_user_id, target_user_id, action)
                 VALUES ($1, $2, $3)`,
                [
                    req.authenticatedUserId,
                    userId,
                    isActive ? "user_activated" : "user_deactivated"
                ]
            );
            await client.query("COMMIT");

            return res.json({
                message: `User ${isActive ? "activated" : "deactivated"} successfully`,
                user: updated.rows[0]
            });
        } catch (error) {
            await client.query("ROLLBACK");
            console.error("Failed to change user account status:", error);
            return res.status(500).json({
                message: "Failed to update user account status"
            });
        } finally {
            client.release();
        }
    }
);

app.post(
    "/api/admin/users/:userId/password-reset",
    authenticateToken,
    requireExistingUser,
    authorizeRoles("Admin"),
    async (req, res) => {
        const userId = Number(req.params.userId);
        const { password } = req.body;
        if (!Number.isSafeInteger(userId) || userId <= 0 ||
            !isValidPassword(password)) {
            return res.status(400).json({
                message: "A valid Employee ID and password (12–128 characters with upper/lowercase letters, a number and a symbol) are required"
            });
        }

        const client = await pool.connect();
        try {
            await client.query("BEGIN");
            const target = await client.query(
                "SELECT user_id FROM smftrs.users WHERE user_id = $1 FOR UPDATE",
                [userId]
            );
            if (target.rows.length === 0) {
                await client.query("ROLLBACK");
                return res.status(404).json({ message: "User not found" });
            }

            const passwordHash = await bcrypt.hash(password, 12);
            await client.query(
                "UPDATE smftrs.users SET password_hash = $2 WHERE user_id = $1",
                [userId, passwordHash]
            );
            await client.query(
                `INSERT INTO smftrs.user_management_audit
                    (actor_user_id, target_user_id, action)
                 VALUES ($1, $2, 'password_reset')`,
                [req.authenticatedUserId, userId]
            );
            await client.query("COMMIT");

            return res.json({ message: "User password reset successfully" });
        } catch (error) {
            await client.query("ROLLBACK");
            console.error("Failed to reset managed user password:", error);
            return res.status(500).json({
                message: "Failed to reset user password"
            });
        } finally {
            client.release();
        }
    }
);

app.get(
    "/api/workflow-dashboard",
    authenticateToken,
    requireExistingUser,
    async (req, res) => {
        try {
            const roleResult = await pool.query(
                `SELECT r.role_name
                 FROM smftrs.users u
                 JOIN smftrs.roles r ON r.role_id = u.role_id
                 WHERE u.user_id = $1`,
                [req.authenticatedUserId]
            );
            if (roleResult.rows.length === 0) {
                return res.status(401).json({
                    message: "The account associated with this login no longer exists"
                });
            }

            const roleName = roleResult.rows[0].role_name;
            let query;
            if (roleName === "Admin") {
                query = pool.query(
                    `SELECT
                        (SELECT COUNT(*)::int FROM smftrs.users) AS total_users,
                        (SELECT COUNT(*)::int FROM smftrs.users WHERE is_active) AS active_users,
                        COUNT(*)::int AS total_cases,
                        COUNT(*) FILTER (WHERE current_status = 'Open')::int AS open_cases,
                        COUNT(*) FILTER (
                            WHERE current_status IN ('Under Investigation', 'Assigned to R&D')
                        )::int AS under_investigation_cases,
                        COUNT(*) FILTER (WHERE current_status = 'Closed')::int AS closed_cases
                     FROM smftrs.failure_cases`
                );
            } else if (roleName === "Field Executive") {
                query = pool.query(
                    `SELECT
                        COUNT(*) FILTER (WHERE reported_by = $1)::int AS my_reported_cases,
                        COUNT(*) FILTER (
                            WHERE reported_by = $1 AND current_status = 'Open'
                        )::int AS open_cases,
                        COUNT(*) FILTER (
                            WHERE current_status = 'Returned to Field'
                              AND assigned_to = $1
                        )::int AS returned_cases,
                        COUNT(*) FILTER (
                            WHERE reported_by = $1 AND current_status = 'Closed'
                        )::int AS closed_cases
                     FROM smftrs.failure_cases
                     WHERE reported_by = $1 OR assigned_to = $1`,
                    [req.authenticatedUserId]
                );
            } else if (roleName === "QA/QC") {
                query = pool.query(
                    `SELECT
                        COUNT(*) FILTER (
                            WHERE fc.current_status = 'Open'
                              AND (fc.assigned_to IS NULL OR fc.assigned_to = $1)
                              AND NOT EXISTS (
                                  SELECT 1 FROM smftrs.qa_inspections q
                                  WHERE q.failure_id = fc.failure_id
                              )
                        )::int AS cases_awaiting_qa,
                        COUNT(*) FILTER (
                            WHERE fc.current_status = 'Returned to QA'
                              AND fc.assigned_to = $1
                        )::int AS cases_returned_from_rd,
                        COUNT(*) FILTER (
                            WHERE fc.current_status = 'Returned to Field'
                        )::int AS cases_returned_to_field,
                        COUNT(*) FILTER (
                            WHERE fc.current_status = 'Closed'
                        )::int AS closed_cases
                     FROM smftrs.failure_cases fc
                     WHERE fc.current_status IN (
                        'Open', 'Returned to QA', 'Returned to Field', 'Closed'
                     )
                       AND (
                            fc.assigned_to = $1
                            OR fc.current_status IN ('Open', 'Returned to Field', 'Closed')
                       )`,
                    [req.authenticatedUserId]
                );
            } else if (roleName === "R&D") {
                query = pool.query(
                    `SELECT
                        COUNT(*) FILTER (
                            WHERE current_status IN ('Assigned to R&D', 'Under Investigation')
                              AND assigned_to = $1
                        )::int AS cases_assigned_to_rd,
                        COUNT(*) FILTER (
                            WHERE current_status = 'Under Investigation'
                              AND assigned_to = $1
                        )::int AS under_investigation_cases,
                        (SELECT COUNT(DISTINCT h.failure_id)::int
                         FROM smftrs.failure_status_history h
                         WHERE h.changed_by = $1
                           AND h.new_status = 'Returned to QA'
                           AND h.remarks LIKE 'R&D analysis submitted to QA:%'
                        ) AS cases_submitted_to_qa
                     FROM smftrs.failure_cases
                     WHERE assigned_to = $1 OR current_status = 'Returned to QA'`,
                    [req.authenticatedUserId]
                );
            } else {
                query = pool.query(
                    `SELECT
                        COUNT(*)::int AS total_cases,
                        COUNT(*) FILTER (WHERE current_status = 'Open')::int AS open_cases,
                        COUNT(*) FILTER (
                            WHERE current_status IN ('Under Investigation', 'Assigned to R&D')
                        )::int AS under_investigation_cases,
                        COUNT(*) FILTER (WHERE current_status = 'Closed')::int AS closed_cases
                     FROM smftrs.failure_cases`
                );
            }

            const result = await query;
            return res.json({ role_name: roleName, ...result.rows[0] });
        } catch (error) {
            console.error("Failed to fetch role dashboard summary:", error);
            return res.status(500).json({
                message: "Failed to fetch dashboard summary"
            });
        }
    }
);

app.get(
    "/api/field-cases",
    authenticateToken,
    requireExistingUser,
    authorizeRoles("Field Executive"),
    async (req, res) => {
        try {
            const result = await pool.query(
                `SELECT
                    fc.failure_id,
                    fc.failure_case_no,
                    fc.meter_id,
                    m.meter_serial_no,
                    m.utility,
                    m.package_no,
                    m.meter_type,
                    fc.failure_date,
                    fc.reported_date,
                    fc.description,
                    fc.severity,
                    fc.current_status,
                    fc.assigned_to,
                    fc.field_location,
                    fc.meter_condition,
                    fc.meter_connection_condition,
                    fc.smart_app_data_downloaded,
                    fc.reported_by,
                    fc.assigned_to
                 FROM smftrs.failure_cases fc
                 LEFT JOIN smftrs.meters m ON m.meter_id::text = fc.meter_id
                 WHERE fc.reported_by = $1 OR fc.assigned_to = $1
                 ORDER BY fc.updated_at DESC NULLS LAST, fc.failure_id DESC
                 LIMIT 200`,
                [req.authenticatedUserId]
            );
            return res.json(result.rows);
        } catch (error) {
            console.error("Failed to fetch Field Executive cases:", error);
            return res.status(500).json({
                message: "Failed to fetch your failure cases"
            });
        }
    }
);

app.patch(
    "/api/field-cases/:failureId",
    authenticateToken,
    requireExistingUser,
    authorizeRoles("Field Executive"),
    async (req, res) => {
        const failureId = Number(req.params.failureId);
        const editableFields = [
            "field_location",
            "description",
            "smart_app_data_downloaded",
            "meter_condition",
            "meter_connection_condition"
        ];
        if (!Number.isSafeInteger(failureId) || failureId <= 0) {
            return res.status(400).json({ message: "A valid failure case ID is required" });
        }

        const providedFields = editableFields.filter((field) =>
            Object.prototype.hasOwnProperty.call(req.body, field)
        );
        if (providedFields.length === 0) {
            return res.status(400).json({
                message: "Provide at least one field observation to update"
            });
        }

        const textFields = [
            "field_location",
            "description",
            "meter_condition",
            "meter_connection_condition"
        ];
        if (
            textFields.some(
                (field) =>
                    req.body[field] != null &&
                    typeof req.body[field] !== "string"
            ) ||
            (req.body.smart_app_data_downloaded != null &&
                typeof req.body.smart_app_data_downloaded !== "boolean") ||
            (req.body.description != null &&
                req.body.description.trim() === "")
        ) {
            return res.status(400).json({
                message: "Field observations must be text, description cannot be empty, and smart-app data must be Yes or No"
            });
        }

        const fieldLabels = {
            field_location: "Field location",
            description: "Updated failure description",
            smart_app_data_downloaded: "Smart-app data downloaded",
            meter_condition: "Meter condition",
            meter_connection_condition: "Meter connection condition"
        };
        const fieldUpdateDetails = providedFields
            .map((field) => {
                const value =
                    field === "smart_app_data_downloaded"
                        ? req.body[field] == null
                            ? null
                            : req.body[field]
                                ? "Yes"
                                : "No"
                        : req.body[field]?.trim() || null;
                return value == null
                    ? null
                    : `${fieldLabels[field]}: ${value}`;
            })
            .filter(Boolean);
        const historyRemarks = [
            "Field information updated; case returned for QA review",
            ...fieldUpdateDetails
        ].join(" | ");

        const client = await pool.connect();
        try {
            await client.query("BEGIN");
            const caseResult = await client.query(
                `SELECT failure_id, current_status
                 FROM smftrs.failure_cases
                 WHERE failure_id = $1
                   AND assigned_to = $2
                   AND current_status = 'Returned to Field'
                 FOR UPDATE`,
                [failureId, req.authenticatedUserId]
            );
            if (caseResult.rows.length === 0) {
                await client.query("ROLLBACK");
                return res.status(404).json({
                    message: "No returned case assigned to you was found"
                });
            }

            const qaAssignee = await client.query(
                `SELECT q.inspected_by
                 FROM smftrs.qa_inspections q
                 JOIN smftrs.users u ON u.user_id = q.inspected_by
                 JOIN smftrs.roles r ON r.role_id = u.role_id
                 WHERE q.failure_id = $1
                   AND r.role_name = 'QA/QC'
                   AND u.is_active = true
                 ORDER BY q.inspection_date DESC NULLS LAST, q.qa_inspection_id DESC
                 LIMIT 1`,
                [failureId]
            );

            const assignments = [];
            const values = [failureId];
            for (const field of providedFields) {
                values.push(
                    field === "description" ||
                        field === "smart_app_data_downloaded"
                        ? req.body[field]
                        : req.body[field]?.trim() || null
                );
                assignments.push(`${field} = $${values.length}`);
            }
            values.push(qaAssignee.rows[0]?.inspected_by ?? null);
            const assigneeParameter = values.length;
            const updateResult = await client.query(
                `UPDATE smftrs.failure_cases
                 SET ${assignments.join(", ")},
                     current_status = 'Open',
                     assigned_to = $${assigneeParameter},
                     updated_at = CURRENT_TIMESTAMP
                 WHERE failure_id = $1
                 RETURNING failure_id, failure_case_no, current_status, assigned_to`,
                values
            );
            await client.query(
                `INSERT INTO smftrs.failure_status_history
                    (failure_id, status, new_status, changed_by, remarks)
                 VALUES ($1, $2, 'Open', $3, $4)`,
                [
                    failureId,
                    caseResult.rows[0].current_status,
                    req.authenticatedUserId,
                    historyRemarks
                ]
            );
            await client.query("COMMIT");

            return res.json({
                message: "Field information updated and returned for QA review",
                failureCase: updateResult.rows[0]
            });
        } catch (error) {
            await client.query("ROLLBACK");
            console.error("Failed to update returned field case:", error);
            return res.status(500).json({
                message: "Failed to update the returned case"
            });
        } finally {
            client.release();
        }
    }
);

app.get("/api/meters", async (req, res) => {
    try {
        const result = await pool.query(
            "SELECT * FROM smftrs.meters ORDER BY meter_id LIMIT 100"
        );

        res.json(result.rows);
    } catch (error) {
        console.error(error);

        res.status(500).json({
            message: "Failed to fetch meter data",
            error: error.message
        });
    }
});

app.get("/api/failure-categories", async (req, res) => {
    try {
        const result = await pool.query(
            "SELECT * FROM smftrs.failure_categories ORDER BY failure_category_id"
        );

        res.json(result.rows);
    } catch (error) {
        console.error(error);

        res.status(500).json({
            message: "Failed to fetch failure categories",
            error: error.message
        });
    }
});

app.get("/api/failure-types", async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT *
             FROM smftrs.failure_types
             ORDER BY failure_type_id`
        );

        res.json(result.rows);
    } catch (error) {
        console.error(error);

        res.status(500).json({
            message: "Failed to fetch failure types",
            error: error.message
        });
    }
});

app.get(
    "/api/failure-cases",
    authenticateToken,
    requireExistingUser,
    authorizeRoles("Admin", "Field Executive"),
    async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT fc.*
             FROM smftrs.failure_cases fc
             JOIN smftrs.users u ON u.user_id = $1
             JOIN smftrs.roles r ON r.role_id = u.role_id
             WHERE r.role_name <> 'Field Executive'
                OR fc.reported_by = $1
                OR fc.assigned_to = $1
             ORDER BY fc.failure_id DESC
             LIMIT 200`,
            [req.authenticatedUserId]
        );

        res.json(result.rows);
    } catch (error) {
        console.error(error);

        res.status(500).json({
            message: "Failed to fetch failure cases",
            error: error.message
            }
        );
    }
});

app.get(
    "/api/failure-cases/:failureId/attachments",
    authenticateToken,
    requireExistingUser,
    validateFailureAttachmentCaseId,
    async (req, res) => {
        try {
            const caseResult = await pool.query(
                "SELECT failure_id FROM smftrs.failure_cases WHERE failure_id = $1",
                [req.failureAttachmentCaseId]
            );
            if (caseResult.rows.length === 0) {
                return res.status(404).json({
                    message: "Failure case not found"
                });
            }

            const result = await pool.query(
                `SELECT
                    a.attachment_id,
                    a.failure_id,
                    a.file_name,
                    a.file_type,
                    a.uploaded_by,
                    a.uploaded_at,
                    a.description,
                    a.attachment_category,
                    a.file_path,
                    u.name AS uploaded_by_name
                 FROM smftrs.failure_attachments a
                 LEFT JOIN smftrs.users u ON u.user_id = a.uploaded_by
                 WHERE a.failure_id = $1
                 ORDER BY a.uploaded_at DESC NULLS LAST, a.attachment_id DESC`,
                [req.failureAttachmentCaseId]
            );

            return res.json(result.rows.map((attachment) => {
                const storedPath = getStoredAttachmentPath(attachment.file_path);
                const metadata = { ...attachment };
                delete metadata.file_path;

                return {
                    ...metadata,
                    download_available: Boolean(
                        storedPath && fs.existsSync(storedPath)
                    )
                };
            }));
        } catch (error) {
            console.error("Failed to fetch failure attachments:", error);

            return res.status(500).json({
                message: "Failed to fetch attachments for this failure case"
            });
        }
    }
);

app.post(
    "/api/failure-cases/:failureId/attachments",
    authenticateToken,
    requireExistingUser,
    validateFailureAttachmentCaseId,
    handleAttachmentUpload,
    async (req, res) => {
        let storedPath;

        try {
            const caseResult = await pool.query(
                "SELECT failure_id FROM smftrs.failure_cases WHERE failure_id = $1",
                [req.failureAttachmentCaseId]
            );
            if (caseResult.rows.length === 0) {
                return res.status(404).json({
                    message: "Failure case not found"
                });
            }

            if (!req.file) {
                return res.status(400).json({
                    message: "Choose an attachment file to upload"
                });
            }

            const extension = path.extname(req.file.originalname).toLowerCase();
            const attachmentType = allowedAttachmentTypes[extension];
            if (
                (req.body.description != null &&
                    typeof req.body.description !== "string") ||
                (req.body.attachment_category != null &&
                    typeof req.body.attachment_category !== "string")
            ) {
                return res.status(400).json({
                    message: "Attachment description and category must be text"
                });
            }

            if (
                !attachmentType ||
                req.file.mimetype !== attachmentType.mimeType ||
                !hasValidAttachmentSignature(req.file, extension)
            ) {
                return res.status(400).json({
                    message: "The file content does not match a supported JPEG, PNG, WebP or PDF file"
                });
            }

            const fileName = req.file.originalname
                .replace(/\\/g, "/")
                .split("/")
                .pop()
                .replace(/[\u0000-\u001f\u007f]/g, "")
                .trim();
            const description = req.body.description?.trim() || null;
            const attachmentCategory =
                req.body.attachment_category?.trim() || null;

            if (
                !fileName ||
                fileName.length > 255 ||
                (req.body.description != null &&
                    req.body.description.length > 2000) ||
                (req.body.attachment_category != null &&
                    req.body.attachment_category.length > 50)
            ) {
                return res.status(400).json({
                    message: "File name must be at most 255 characters, category at most 50, and description at most 2000"
                });
            }

            const storageName = `${randomUUID()}${extension}`;
            storedPath = path.join(attachmentDirectory, storageName);
            await fs.promises.mkdir(attachmentDirectory, { recursive: true });
            await fs.promises.writeFile(storedPath, req.file.buffer, {
                flag: "wx"
            });

            const result = await pool.query(
                `INSERT INTO smftrs.failure_attachments (
                    failure_id,
                    file_name,
                    file_type,
                    file_path,
                    uploaded_by,
                    description,
                    attachment_category
                )
                VALUES ($1, $2, $3, $4, $5, $6, $7)
                RETURNING
                    attachment_id,
                    failure_id,
                    file_name,
                    file_type,
                    uploaded_by,
                    uploaded_at,
                    description,
                    attachment_category`,
                [
                    req.failureAttachmentCaseId,
                    fileName,
                    attachmentType.fileType,
                    storageName,
                    req.authenticatedUserId,
                    description,
                    attachmentCategory
                ]
            );

            return res.status(201).json({
                message: "Attachment uploaded successfully",
                attachment: result.rows[0]
            });
        } catch (error) {
            if (storedPath) {
                try {
                    await fs.promises.unlink(storedPath);
                } catch (cleanupError) {
                    if (cleanupError.code !== "ENOENT") {
                        console.error("Failed to remove an unregistered attachment:", cleanupError);
                    }
                }
            }

            console.error("Failed to save failure attachment:", error);
            return res.status(500).json({
                message: "Failed to save the attachment"
            });
        }
    }
);

app.get(
    "/api/attachments/:attachmentId/download",
    authenticateToken,
    requireExistingUser,
    async (req, res) => {
        try {
            const attachmentId = Number(req.params.attachmentId);
            if (!Number.isSafeInteger(attachmentId) || attachmentId <= 0) {
                return res.status(400).json({
                    message: "A valid attachment ID is required"
                });
            }

            const result = await pool.query(
                `SELECT file_name, file_type, file_path
                 FROM smftrs.failure_attachments
                 WHERE attachment_id = $1`,
                [attachmentId]
            );
            if (result.rows.length === 0) {
                return res.status(404).json({
                    message: "Attachment not found"
                });
            }

            const attachment = result.rows[0];
            const storedPath = getStoredAttachmentPath(attachment.file_path);
            if (!storedPath) {
                return res.status(404).json({
                    message: "The stored attachment file is unavailable"
                });
            }

            try {
                await fs.promises.access(storedPath, fs.constants.R_OK);
            } catch (error) {
                if (error.code === "ENOENT") {
                    return res.status(404).json({
                        message: "The stored attachment file is unavailable"
                    });
                }
                throw error;
            }

            const extension = path.extname(attachment.file_path).toLowerCase();
            const mimeType = allowedAttachmentTypes[extension]?.mimeType;
            if (!mimeType) {
                return res.status(404).json({
                    message: "The stored attachment file is unavailable"
                });
            }

            res.type(mimeType);
            return res.download(storedPath, attachment.file_name, (error) => {
                if (error) {
                    console.error("Failed to download failure attachment:", error);
                    if (!res.headersSent) {
                        res.status(500).json({
                            message: "Failed to download the attachment"
                        });
                    }
                }
            });
        } catch (error) {
            console.error("Failed to retrieve failure attachment:", error);
            return res.status(500).json({
                message: "Failed to retrieve the attachment"
            });
        }
    }
);

app.post(
    "/api/failure-cases",
    authenticateToken,
    requireExistingUser,
    authorizeRoles("Field Executive", "Admin"),
    async (req, res) => {
    try {
        const {
            meter_id,
            new_meter,
            meter_updates,
            failure_type_id,
            failure_date,
            description,
            severity,
            failure_category_id,
            field_location,
            smart_app_data_downloaded,
            meter_condition,
            meter_connection_condition
        } = req.body;

        const meterId = String(meter_id ?? "").trim();
        const categoryId = Number(failure_category_id);
        const typeId = Number(failure_type_id);
        const allowedSeverities = ["Critical", "High", "Medium", "Low"];
        const meterTextLimits = {
            meter_serial_no: 50,
            meter_category: 50,
            meter_type: 50,
            firmware_version: 50,
            utility: 250,
            location: 250,
            package_no: 100,
            project_code: 100
        };
        const isNewMeter = new_meter != null;
        const hasMeterUpdates = meter_updates != null;
        const submittedMeterDetails = isNewMeter ? new_meter : meter_updates;
        const missingFailureFields = [];

        if (
            isNewMeter
                ? typeof new_meter !== "object" ||
                  Array.isArray(new_meter) ||
                  typeof new_meter.meter_serial_no !== "string" ||
                  new_meter.meter_serial_no.trim() === "" ||
                  Boolean(meterId)
                : !meterId
        ) {
            missingFailureFields.push(
                isNewMeter ? "meter serial number" : "meter"
            );
        }
        if (!Number.isSafeInteger(categoryId) || categoryId <= 0) {
            missingFailureFields.push("failure category");
        }
        if (!Number.isSafeInteger(typeId) || typeId <= 0) {
            missingFailureFields.push("failure type");
        }
        if (
            typeof failure_date !== "string" ||
            failure_date.trim() === "" ||
            Number.isNaN(Date.parse(failure_date))
        ) {
            missingFailureFields.push("failure date");
        }
        if (typeof description !== "string" || description.trim() === "") {
            missingFailureFields.push("failure description");
        }

        if (
            missingFailureFields.length > 0 ||
            (hasMeterUpdates &&
                (isNewMeter ||
                    typeof meter_updates !== "object" ||
                    Array.isArray(meter_updates) ||
                    typeof meter_updates.meter_serial_no !== "string" ||
                    meter_updates.meter_serial_no.trim() === "")) ||
            !Number.isSafeInteger(categoryId) ||
            categoryId <= 0 ||
            !Number.isSafeInteger(typeId) ||
            typeId <= 0 ||
            typeof failure_date !== "string" ||
            failure_date.trim() === "" ||
            Number.isNaN(Date.parse(failure_date)) ||
            typeof description !== "string" ||
            description.trim() === ""
        ) {
            return res.status(400).json({
                message:
                    missingFailureFields.length > 0
                        ? `Complete the required fields: ${missingFailureFields.join(", ")}.`
                        : "Valid meter details are required for an existing meter update"
            });
        }

        if (isNewMeter || hasMeterUpdates) {
            for (const [field, maxLength] of Object.entries(meterTextLimits)) {
                const value = submittedMeterDetails[field];
                if (
                    value != null &&
                    (typeof value !== "string" || value.trim().length > maxLength)
                ) {
                    return res.status(400).json({
                        message: `${field.replaceAll("_", " ")} must be text of at most ${maxLength} characters`
                    });
                }
            }

            for (const field of ["manufacturing_date", "installation_date"]) {
                const value = submittedMeterDetails[field];
                if (value != null && value !== "") {
                    const parsedDate = new Date(`${value}T00:00:00.000Z`);
                    if (
                        typeof value !== "string" ||
                        !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
                        Number.isNaN(parsedDate.getTime()) ||
                        parsedDate.toISOString().slice(0, 10) !== value
                    ) {
                        return res.status(400).json({
                            message: `${field.replaceAll("_", " ")} must be a valid date`
                        });
                    }
                }
            }
        }

        const severityValue = severity;
        if (!allowedSeverities.includes(severityValue)) {
            return res.status(400).json({
                message: "Severity must be Critical, High, Medium or Low"
            });
        }

        const optionalTextFields = [
            field_location,
            meter_condition,
            meter_connection_condition
        ];
        if (
            optionalTextFields.some(
                (value) => value != null && typeof value !== "string"
            ) ||
            (smart_app_data_downloaded != null &&
                typeof smart_app_data_downloaded !== "boolean")
        ) {
            return res.status(400).json({
                message: "Location and meter condition fields must be text, and smart-app data must be Yes or No"
            });
        }

        const userResult = await pool.query(
            "SELECT user_id FROM smftrs.users WHERE user_id = $1",
            [req.authenticatedUserId]
        );

        if (userResult.rows.length === 0) {
            return res.status(401).json({
                message: "The account associated with this login no longer exists"
            });
        }

        if (!isNewMeter) {
            const meterResult = await pool.query(
                "SELECT meter_id FROM smftrs.meters WHERE meter_id::text = $1",
                [meterId]
            );

            if (meterResult.rows.length === 0) {
                return res.status(400).json({
                    message: "The selected meter does not exist"
                });
            }
        }

        const typeResult = await pool.query(
            `SELECT failure_type_id
             FROM smftrs.failure_types
             WHERE failure_type_id = $1
               AND failure_category_id = $2
               AND COALESCE(is_active, true) = true`,
            [typeId, categoryId]
        );

        if (typeResult.rows.length === 0) {
            return res.status(400).json({
                message: "The selected failure type is unavailable for this category"
            });
        }

        const client = await pool.connect();
        let failure;
        try {
            await client.query("BEGIN");

            let failureMeterId = meterId;
            if (isNewMeter) {
                await client.query(
                    "LOCK TABLE smftrs.meters IN EXCLUSIVE MODE"
                );
                await client.query(
                    `SELECT setval(
                        pg_get_serial_sequence('smftrs.meters', 'meter_id'),
                        GREATEST(
                            COALESCE(
                                (SELECT MAX(meter_id) FROM smftrs.meters),
                                0
                            ),
                            (SELECT last_value FROM smftrs.meters_meter_id_seq)
                        ),
                        EXISTS (SELECT 1 FROM smftrs.meters)
                            OR (
                                SELECT is_called
                                FROM smftrs.meters_meter_id_seq
                            )
                    )`
                );
                const meterResult = await client.query(
                    `INSERT INTO smftrs.meters (
                        meter_serial_no,
                        meter_category,
                        meter_type,
                        manufacturing_date,
                        firmware_version,
                        utility,
                        location,
                        installation_date,
                        package_no,
                        project_code
                    )
                    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
                    RETURNING meter_id`,
                    [
                        new_meter.meter_serial_no.trim(),
                        new_meter.meter_category?.trim() || null,
                        new_meter.meter_type?.trim() || null,
                        new_meter.manufacturing_date || null,
                        new_meter.firmware_version?.trim() || null,
                        new_meter.utility?.trim() || null,
                        new_meter.location?.trim() || null,
                        new_meter.installation_date || null,
                        new_meter.package_no?.trim() || null,
                        new_meter.project_code?.trim() || null
                    ]
                );
                failureMeterId = String(meterResult.rows[0].meter_id);
            } else if (hasMeterUpdates) {
                const updateResult = await client.query(
                    `UPDATE smftrs.meters
                     SET meter_serial_no = $2,
                         meter_category = $3,
                         meter_type = $4,
                         manufacturing_date = $5,
                         firmware_version = $6,
                         utility = $7,
                         location = $8,
                         installation_date = $9,
                         package_no = $10,
                         project_code = $11
                     WHERE meter_id::text = $1
                     RETURNING meter_id`,
                    [
                        meterId,
                        meter_updates.meter_serial_no.trim(),
                        meter_updates.meter_category?.trim() || null,
                        meter_updates.meter_type?.trim() || null,
                        meter_updates.manufacturing_date || null,
                        meter_updates.firmware_version?.trim() || null,
                        meter_updates.utility?.trim() || null,
                        meter_updates.location?.trim() || null,
                        meter_updates.installation_date || null,
                        meter_updates.package_no?.trim() || null,
                        meter_updates.project_code?.trim() || null
                    ]
                );
                if (updateResult.rows.length === 0) {
                    const meterNotFoundError = new Error(
                        "The selected meter no longer exists"
                    );
                    meterNotFoundError.code = "METER_NOT_FOUND";
                    throw meterNotFoundError;
                }
            }

            const result = await client.query(
                `INSERT INTO smftrs.failure_cases (
                    meter_id,
                    reported_by,
                    failure_type_id,
                    failure_date,
                    description,
                    severity,
                    failure_category_id,
                    field_location,
                    smart_app_data_downloaded,
                    meter_condition,
                    meter_connection_condition,
                    current_status
                )
                VALUES (
                    $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'Open'
                )
                RETURNING *`,
                [
                    failureMeterId,
                    req.authenticatedUserId,
                    typeId,
                    failure_date,
                    description.trim(),
                    severityValue,
                    categoryId,
                    field_location ?? null,
                    smart_app_data_downloaded ?? false,
                    meter_condition ?? null,
                    meter_connection_condition ?? null
                ]
            );
            failure = result.rows[0];

            await client.query(
                `INSERT INTO smftrs.failure_status_history (
                    failure_id,
                    status,
                    new_status,
                    changed_by,
                    remarks
                )
                VALUES ($1, $2, $2, $3, $4)`,
                [
                    failure.failure_id,
                    failure.current_status || "Open",
                    req.authenticatedUserId,
                    "Case created"
                ]
            );

            await client.query("COMMIT");
        } catch (error) {
            await client.query("ROLLBACK");
            throw error;
        } finally {
            client.release();
        }

        return res.status(201).json({
            message: "Failure report created successfully",
            failure,
            failure_case_no: failure.failure_case_no,
            meter_created: isNewMeter,
            meter_updated: hasMeterUpdates
        });
    } catch (error) {
        if (
            error.code === "23505" &&
            error.constraint === "meters_meter_serial_no_key"
        ) {
            return res.status(409).json({
                message: "A meter with this serial number is already registered. Select it from the existing meter list instead."
            });
        }
        if (error.code === "METER_NOT_FOUND") {
            return res.status(404).json({
                message: error.message
            });
        }

        console.error(error);

        res.status(500).json({
            message: "Failed to create failure report",
        });
    }
    }
);

app.get(
    "/api/workflow-assignees",
    authenticateToken,
    requireExistingUser,
    authorizeRoles("QA/QC", "Admin"),
    async (req, res) => {
        try {
            const result = await pool.query(
                `SELECT u.user_id, u.name, r.role_name
                 FROM smftrs.users u
                 JOIN smftrs.roles r ON r.role_id = u.role_id
                 WHERE u.is_active = true
                   AND r.role_name = ANY($1::text[])
                 ORDER BY r.role_name, u.name, u.user_id`,
                [["Field Executive", "R&D"]]
            );
            return res.json(result.rows);
        } catch (error) {
            console.error("Failed to fetch workflow assignees:", error);
            return res.status(500).json({
                message: "Failed to fetch available workflow assignees"
            });
        }
    }
);

app.get(
    "/api/qa-inspections/cases",
    authenticateToken,
    requireExistingUser,
    authorizeRoles("QA/QC", "Admin"),
    async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT
                fc.failure_id,
                fc.failure_case_no,
                fc.meter_id,
                m.meter_serial_no,
                fc.failure_type_id,
                ft.failure_type_name,
                fc.failure_category_id,
                cat.failure_category_name,
                fc.failure_date,
                fc.reported_date,
                fc.description,
                fc.severity,
                fc.current_status,
                fc.reported_by,
                fc.assigned_to,
                fc.field_location,
                latest.qa_result AS latest_qa_result,
                latest.inspection_date AS latest_inspection_date
             FROM smftrs.failure_cases fc
             LEFT JOIN smftrs.meters m
                ON m.meter_id::text = fc.meter_id
             LEFT JOIN smftrs.failure_types ft
                ON ft.failure_type_id = fc.failure_type_id
             LEFT JOIN smftrs.failure_categories cat
                ON cat.failure_category_id = fc.failure_category_id
             LEFT JOIN LATERAL (
                SELECT qa_result, inspection_date
                FROM smftrs.qa_inspections
                WHERE failure_id = fc.failure_id
                ORDER BY inspection_date DESC NULLS LAST, qa_inspection_id DESC
                LIMIT 1
             ) latest ON true
             WHERE $1 = 'Admin'
                OR (
                    $1 = 'QA/QC'
                    AND (
                        (fc.current_status = 'Open'
                            AND (fc.assigned_to IS NULL OR fc.assigned_to = $2))
                        OR (fc.current_status = 'Returned to QA'
                            AND fc.assigned_to = $2)
                        OR fc.current_status IN ('Returned to Field', 'Closed')
                    )
                )
             ORDER BY fc.failure_id DESC
             LIMIT 200`,
            [req.authenticatedRoleName, req.authenticatedUserId]
        );

        res.json(result.rows);
    } catch (error) {
        console.error("Failed to fetch QA inspection cases:", error);

        res.status(500).json({
            message: "Failed to fetch cases for QA inspection"
        });
    }
    }
);

app.get(
    "/api/qa-inspections/cases/:failureId",
    authenticateToken,
    requireExistingUser,
    authorizeRoles("QA/QC", "Admin"),
    async (req, res) => {
        try {
            const failureId = Number(req.params.failureId);
            if (!Number.isSafeInteger(failureId) || failureId <= 0) {
                return res.status(400).json({
                    message: "A valid failure case ID is required"
                });
            }

            const caseResult = await pool.query(
                `SELECT
                    fc.failure_id,
                    fc.failure_case_no,
                    fc.meter_id,
                    m.meter_serial_no,
                    fc.failure_type_id,
                    ft.failure_type_name,
                    fc.failure_category_id,
                    cat.failure_category_name,
                    fc.failure_date,
                    fc.reported_date,
                    fc.description,
                    fc.severity,
                    fc.current_status,
                    fc.reported_by,
                    fc.assigned_to,
                    fc.field_location,
                    fc.meter_condition,
                    fc.meter_connection_condition,
                    fc.smart_app_data_downloaded,
                    m.meter_type,
                    m.meter_category,
                    m.firmware_version,
                    m.manufacturing_date,
                    m.installation_date,
                    m.utility,
                    m.location AS meter_location,
                    m.package_no,
                    m.project_code,
                    reporter.name AS reported_by_name,
                    assignee.name AS assigned_to_name
                 FROM smftrs.failure_cases fc
                 LEFT JOIN smftrs.meters m
                    ON m.meter_id::text = fc.meter_id
                 LEFT JOIN smftrs.failure_types ft
                    ON ft.failure_type_id = fc.failure_type_id
                 LEFT JOIN smftrs.failure_categories cat
                    ON cat.failure_category_id = fc.failure_category_id
                 LEFT JOIN smftrs.users reporter
                    ON reporter.user_id = fc.reported_by
                 LEFT JOIN smftrs.users assignee
                    ON assignee.user_id = fc.assigned_to
                 WHERE fc.failure_id = $1`,
                [failureId]
            );

            if (caseResult.rows.length === 0) {
                return res.status(404).json({
                    message: "Failure case not found"
                });
            }

            const inspectionResult = await pool.query(
                `SELECT
                    q.qa_inspection_id,
                    q.failure_id,
                    q.inspected_by,
                    u.name AS inspected_by_name,
                    q.inspection_date,
                    q.physical_condition,
                    q.wiring_condition,
                    q.power_supply_status,
                    q.observations,
                    q.qa_result,
                    q.remarks,
                    q.hes_bcs_finding,
                    q.created_at
                 FROM smftrs.qa_inspections q
                 LEFT JOIN smftrs.users u ON u.user_id = q.inspected_by
                 WHERE q.failure_id = $1
                 ORDER BY q.inspection_date DESC NULLS LAST, q.qa_inspection_id DESC`,
                [failureId]
            );

            const analysisResult = await pool.query(
                `SELECT
                    rd.rd_analysis_id,
                    rd.analysed_by,
                    u.name AS analysed_by_name,
                    rd.analysis_date,
                    rd.technical_observation,
                    rd.log_analysis,
                    rd.firmware_analysis,
                    rd.analysis_result,
                    rd.recommendation,
                    rd.root_cause,
                    rd.corrective_action,
                    rd.preventive_action
                 FROM smftrs.rd_analyses rd
                 LEFT JOIN smftrs.users u ON u.user_id = rd.analysed_by
                 WHERE rd.failure_id = $1
                 ORDER BY rd.analysis_date DESC NULLS LAST, rd.rd_analysis_id DESC`,
                [failureId]
            );

            const statusHistoryResult = await pool.query(
                `SELECT
                    h.status_history_id,
                    h.status,
                    h.new_status,
                    h.changed_by,
                    u.name AS changed_by_name,
                    h.changed_at,
                    h.remarks
                 FROM smftrs.failure_status_history h
                 LEFT JOIN smftrs.users u ON u.user_id = h.changed_by
                 WHERE h.failure_id = $1
                 ORDER BY h.changed_at DESC NULLS LAST, h.status_history_id DESC`,
                [failureId]
            );

            const attachmentResult = await pool.query(
                `SELECT
                    a.attachment_id,
                    a.failure_id,
                    a.file_name,
                    a.file_type,
                    a.uploaded_by,
                    u.name AS uploaded_by_name,
                    a.uploaded_at,
                    a.description,
                    a.attachment_category,
                    a.file_path
                 FROM smftrs.failure_attachments a
                 LEFT JOIN smftrs.users u ON u.user_id = a.uploaded_by
                 WHERE a.failure_id = $1
                 ORDER BY a.uploaded_at DESC NULLS LAST, a.attachment_id DESC`,
                [failureId]
            );

            return res.json({
                failureCase: caseResult.rows[0],
                inspections: inspectionResult.rows,
                rdAnalyses: analysisResult.rows,
                statusHistory: statusHistoryResult.rows,
                attachments: attachmentResult.rows.map((attachment) => {
                    const storedPath = getStoredAttachmentPath(
                        attachment.file_path
                    );
                    const metadata = { ...attachment };
                    delete metadata.file_path;

                    return {
                        ...metadata,
                        download_available: Boolean(
                            storedPath && fs.existsSync(storedPath)
                        )
                    };
                })
            });
        } catch (error) {
            console.error("Failed to fetch QA inspection details:", error);

            return res.status(500).json({
                message: "Failed to fetch QA inspection details"
            });
        }
    }
);

app.post(
    "/api/qa-inspections",
    authenticateToken,
    authorizeRoles("QA/QC", "Admin"),
    async (req, res) => {
        try {
            const {
                failure_id,
                inspection_date,
                physical_condition,
                wiring_condition,
                power_supply_status,
                observations,
                qa_result,
                remarks,
                hes_bcs_finding
            } = req.body;

            const failureId = Number(failure_id);
            if (
                !Number.isSafeInteger(failureId) ||
                failureId <= 0 ||
                typeof inspection_date !== "string" ||
                inspection_date.trim() === "" ||
                Number.isNaN(Date.parse(inspection_date)) ||
                typeof qa_result !== "string" ||
                qa_result.trim() === "" ||
                qa_result.trim().length > 5000
            ) {
                return res.status(400).json({
                    message: "Failure case, inspection date and a QA result of 1 to 5000 characters are required"
                });
            }

            const varcharFields = [
                [physical_condition, 100],
                [wiring_condition, 100],
                [power_supply_status, 100]
            ];
            const textFields = [observations, remarks, hes_bcs_finding];
            if (
                varcharFields.some(
                    ([value, maxLength]) =>
                        value != null &&
                        (typeof value !== "string" || value.length > maxLength)
                ) ||
                textFields.some(
                    (value) => value != null && typeof value !== "string"
                )
            ) {
                return res.status(400).json({
                    message: "Condition fields must be text up to 100 characters; observation, remark and HES/BCS fields must be text"
                });
            }

            const caseResult = await pool.query(
                `SELECT failure_id, current_status, assigned_to
                 FROM smftrs.failure_cases
                 WHERE failure_id = $1`,
                [failureId]
            );
            if (caseResult.rows.length === 0) {
                return res.status(404).json({
                    message: "Failure case not found"
                });
            }
            if (
                !["Open", "Returned to QA"].includes(
                    caseResult.rows[0].current_status
                ) ||
                (caseResult.rows[0].current_status === "Returned to QA" &&
                    caseResult.rows[0].assigned_to !== req.authenticatedUserId)
            ) {
                return res.status(409).json({
                    message: "This case is not currently assigned to you for QA review"
                });
            }

            const result = await pool.query(
                `INSERT INTO smftrs.qa_inspections (
                    failure_id,
                    inspected_by,
                    inspection_date,
                    physical_condition,
                    wiring_condition,
                    power_supply_status,
                    observations,
                    qa_result,
                    remarks,
                    hes_bcs_finding
                )
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
                RETURNING *`,
                [
                    failureId,
                    req.authenticatedUserId,
                    inspection_date,
                    physical_condition ?? null,
                    wiring_condition ?? null,
                    power_supply_status ?? null,
                    observations ?? null,
                    qa_result.trim(),
                    remarks ?? null,
                    hes_bcs_finding ?? null
                ]
            );

            return res.status(201).json({
                message: "QA inspection saved successfully",
                inspection: result.rows[0]
            });
        } catch (error) {
            console.error("Failed to save QA inspection:", error);

            return res.status(500).json({
                message: "Failed to save QA inspection"
            });
        }
    }
);

app.post(
    "/api/qa-inspections/cases/:failureId/decision",
    authenticateToken,
    requireExistingUser,
    authorizeRoles("QA/QC"),
    async (req, res) => {
        const failureId = Number(req.params.failureId);
        const { action, reason, remarks, target_user_id } = req.body;
        const allowedActions = ["close", "return_to_field", "forward_to_rd"];
        const targetUserId =
            target_user_id == null || target_user_id === ""
                ? null
                : Number(target_user_id);

        if (!Number.isSafeInteger(failureId) || failureId <= 0) {
            return res.status(400).json({
                message: "A valid failure case ID is required"
            });
        }
        if (
            !allowedActions.includes(action) ||
            typeof reason !== "string" ||
            reason.trim() === "" ||
            reason.trim().length > 2000 ||
            (remarks != null &&
                (typeof remarks !== "string" || remarks.length > 2000)) ||
            (action === "close" &&
                (typeof remarks !== "string" || remarks.trim() === "")) ||
            (targetUserId != null &&
                (!Number.isSafeInteger(targetUserId) || targetUserId <= 0))
        ) {
            return res.status(400).json({
                message: "Choose an action and provide a reason; closing a case also requires remarks"
            });
        }

        const client = await pool.connect();
        try {
            await client.query("BEGIN");
            const caseResult = await client.query(
                `SELECT failure_id, failure_case_no, current_status,
                        assigned_to, reported_by
                 FROM smftrs.failure_cases
                 WHERE failure_id = $1
                 FOR UPDATE`,
                [failureId]
            );
            if (caseResult.rows.length === 0) {
                await client.query("ROLLBACK");
                return res.status(404).json({ message: "Failure case not found" });
            }

            const failureCase = caseResult.rows[0];
            if (
                !["Open", "Returned to QA"].includes(
                    failureCase.current_status
                ) ||
                (failureCase.current_status === "Returned to QA" &&
                    failureCase.assigned_to !== req.authenticatedUserId)
            ) {
                await client.query("ROLLBACK");
                return res.status(409).json({
                    message: "This case is not currently assigned to you for QA review"
                });
            }
            const inspectionResult = await client.query(
                `SELECT qa_inspection_id
                 FROM smftrs.qa_inspections
                 WHERE failure_id = $1
                 ORDER BY inspection_date DESC NULLS LAST, qa_inspection_id DESC
                 LIMIT 1`,
                [failureId]
            );
            if (inspectionResult.rows.length === 0) {
                await client.query("ROLLBACK");
                return res.status(409).json({
                    message: "Record QA findings before choosing a case action"
                });
            }

            let newStatus;
            let newAssignee = null;
            if (action === "close") {
                newStatus = "Closed";
            } else if (action === "return_to_field") {
                newStatus = "Returned to Field";
                const reporterResult = await client.query(
                    `SELECT u.user_id, r.role_name, u.is_active
                     FROM smftrs.users u
                     JOIN smftrs.roles r ON r.role_id = u.role_id
                     WHERE u.user_id = $1`,
                    [failureCase.reported_by]
                );
                const reporter = reporterResult.rows[0];
                if (
                    targetUserId == null &&
                    reporter?.role_name === "Field Executive" &&
                    reporter.is_active
                ) {
                    newAssignee = reporter.user_id;
                } else {
                    const selectedFieldExecutive = await client.query(
                        `SELECT u.user_id
                         FROM smftrs.users u
                         JOIN smftrs.roles r ON r.role_id = u.role_id
                         WHERE u.user_id = $1
                           AND r.role_name = 'Field Executive'
                           AND u.is_active = true`,
                        [targetUserId]
                    );
                    if (selectedFieldExecutive.rows.length === 0) {
                        await client.query("ROLLBACK");
                        return res.status(400).json({
                            message: "Select an active Field Executive for this return"
                        });
                    }
                    newAssignee = selectedFieldExecutive.rows[0].user_id;
                }
            } else {
                newStatus = "Assigned to R&D";
                const selectedRdUser = await client.query(
                    `SELECT u.user_id
                     FROM smftrs.users u
                     JOIN smftrs.roles r ON r.role_id = u.role_id
                     WHERE u.user_id = $1
                       AND r.role_name = 'R&D'
                       AND u.is_active = true`,
                    [targetUserId]
                );
                if (selectedRdUser.rows.length === 0) {
                    await client.query("ROLLBACK");
                    return res.status(400).json({
                        message: "Select an active R&D user for this assignment"
                    });
                }
                newAssignee = selectedRdUser.rows[0].user_id;
            }

            const historyRemarks = [
                action === "close" ? `Closure reason: ${reason.trim()}` : reason.trim(),
                remarks?.trim() ? `Remarks: ${remarks.trim()}` : null
            ].filter(Boolean).join("\n");
            await client.query(
                `UPDATE smftrs.failure_cases
                 SET current_status = $2,
                     assigned_to = $3,
                     updated_at = CURRENT_TIMESTAMP
                 WHERE failure_id = $1`,
                [failureId, newStatus, newAssignee]
            );
            const historyResult = await client.query(
                `INSERT INTO smftrs.failure_status_history
                    (failure_id, status, new_status, changed_by, remarks)
                 VALUES ($1, $2, $3, $4, $5)
                 RETURNING status_history_id, failure_id, status, new_status,
                           changed_by, changed_at, remarks`,
                [
                    failureId,
                    failureCase.current_status,
                    newStatus,
                    req.authenticatedUserId,
                    historyRemarks
                ]
            );
            await client.query("COMMIT");

            return res.json({
                message: "QA case action completed successfully",
                failureCase: {
                    failure_id: failureId,
                    failure_case_no: failureCase.failure_case_no,
                    current_status: newStatus,
                    assigned_to: newAssignee
                },
                history: historyResult.rows[0]
            });
        } catch (error) {
            await client.query("ROLLBACK");
            console.error("Failed to complete QA case action:", error);
            return res.status(500).json({
                message: "Failed to complete the QA case action"
            });
        } finally {
            client.release();
        }
    }
);

app.get(
    "/api/rd-analyses/cases",
    authenticateToken,
    requireExistingUser,
    authorizeRoles("R&D", "Admin"),
    async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT
                fc.failure_id,
                fc.failure_case_no,
                fc.meter_id,
                m.meter_serial_no,
                fc.failure_type_id,
                ft.failure_type_name,
                fc.failure_category_id,
                cat.failure_category_name,
                fc.failure_date,
                fc.reported_date,
                fc.description,
                fc.severity,
                fc.current_status,
                fc.assigned_to,
                assignee.name AS assigned_to_name,
                reporter.name AS reported_by_name,
                fc.field_location,
                fc.meter_condition,
                fc.meter_connection_condition,
                latest.analysis_result AS latest_analysis_result,
                latest.analysis_date AS latest_analysis_date,
                latest.analysed_by AS latest_analysed_by,
                latest.analysed_by_name AS latest_analysed_by_name
             FROM smftrs.failure_cases fc
             LEFT JOIN smftrs.meters m
                ON m.meter_id::text = fc.meter_id
             LEFT JOIN smftrs.failure_types ft
                ON ft.failure_type_id = fc.failure_type_id
             LEFT JOIN smftrs.failure_categories cat
                ON cat.failure_category_id = fc.failure_category_id
             LEFT JOIN smftrs.users assignee
                ON assignee.user_id = fc.assigned_to
             LEFT JOIN smftrs.users reporter
                ON reporter.user_id = fc.reported_by
             LEFT JOIN LATERAL (
                SELECT
                    rd.analysis_result,
                    rd.analysis_date,
                    rd.analysed_by,
                    u.name AS analysed_by_name
                FROM smftrs.rd_analyses rd
                LEFT JOIN smftrs.users u ON u.user_id = rd.analysed_by
                WHERE rd.failure_id = fc.failure_id
                ORDER BY rd.analysis_date DESC NULLS LAST, rd.rd_analysis_id DESC
                LIMIT 1
             ) latest ON true
             WHERE $1 = 'Admin'
                OR (
                    $1 = 'R&D'
                    AND (
                        (
                            fc.assigned_to = $2
                            AND fc.current_status IN (
                                'Assigned to R&D', 'Under Investigation'
                            )
                        )
                        OR EXISTS (
                            SELECT 1
                            FROM smftrs.rd_analyses prior
                            WHERE prior.failure_id = fc.failure_id
                              AND prior.analysed_by = $2
                        )
                    )
                )
             ORDER BY fc.failure_id DESC
             LIMIT 200`,
            [req.authenticatedRoleName, req.authenticatedUserId]
        );

        res.json(result.rows);
    } catch (error) {
        console.error("Failed to fetch R&D analysis cases:", error);

        res.status(500).json({
            message: "Failed to fetch cases for R&D analysis"
        });
    }
    }
);

app.get(
    "/api/rd-analyses/cases/:failureId",
    authenticateToken,
    requireExistingUser,
    authorizeRoles("R&D", "Admin"),
    async (req, res) => {
        try {
            const failureId = Number(req.params.failureId);
            if (!Number.isSafeInteger(failureId) || failureId <= 0) {
                return res.status(400).json({
                    message: "A valid failure case ID is required"
                });
            }

            const caseResult = await pool.query(
                `SELECT
                    fc.failure_id,
                    fc.failure_case_no,
                    fc.meter_id,
                    m.meter_serial_no,
                    m.meter_type,
                    m.meter_category,
                    m.firmware_version,
                    m.manufacturing_date,
                    m.installation_date,
                    m.utility,
                    m.location AS meter_location,
                    m.package_no,
                    m.project_code,
                    fc.failure_type_id,
                    ft.failure_type_name,
                    fc.failure_category_id,
                    cat.failure_category_name,
                    fc.failure_date,
                    fc.reported_date,
                    fc.description,
                    fc.severity,
                    fc.current_status,
                    fc.reported_by,
                    reporter.name AS reported_by_name,
                    fc.assigned_to,
                    assignee.name AS assigned_to_name,
                    fc.field_location,
                    fc.meter_condition,
                    fc.meter_connection_condition,
                    fc.smart_app_data_downloaded
                 FROM smftrs.failure_cases fc
                 LEFT JOIN smftrs.meters m
                    ON m.meter_id::text = fc.meter_id
                 LEFT JOIN smftrs.failure_types ft
                    ON ft.failure_type_id = fc.failure_type_id
                 LEFT JOIN smftrs.failure_categories cat
                    ON cat.failure_category_id = fc.failure_category_id
                 LEFT JOIN smftrs.users reporter
                    ON reporter.user_id = fc.reported_by
                 LEFT JOIN smftrs.users assignee
                    ON assignee.user_id = fc.assigned_to
                 WHERE fc.failure_id = $1
                   AND (
                        $2 = 'Admin'
                        OR (
                            $2 = 'R&D'
                            AND (
                                (
                                    fc.assigned_to = $3
                                    AND fc.current_status IN (
                                        'Assigned to R&D', 'Under Investigation'
                                    )
                                )
                                OR EXISTS (
                                    SELECT 1
                                    FROM smftrs.rd_analyses prior
                                    WHERE prior.failure_id = fc.failure_id
                                      AND prior.analysed_by = $3
                                )
                            )
                        )
                   )`,
                [
                    failureId,
                    req.authenticatedRoleName,
                    req.authenticatedUserId
                ]
            );

            if (caseResult.rows.length === 0) {
                return res.status(404).json({
                    message: "Failure case not found or not assigned to this R&D user"
                });
            }

            const qaResult = await pool.query(
                `SELECT
                    q.qa_inspection_id,
                    q.inspected_by,
                    u.name AS inspected_by_name,
                    q.inspection_date,
                    q.physical_condition,
                    q.wiring_condition,
                    q.power_supply_status,
                    q.observations,
                    q.qa_result,
                    q.remarks,
                    q.hes_bcs_finding
                 FROM smftrs.qa_inspections q
                 LEFT JOIN smftrs.users u ON u.user_id = q.inspected_by
                 WHERE q.failure_id = $1
                 ORDER BY q.inspection_date DESC NULLS LAST, q.qa_inspection_id DESC`,
                [failureId]
            );

            const analysisResult = await pool.query(
                `SELECT
                    rd.rd_analysis_id,
                    rd.analysed_by,
                    u.name AS analysed_by_name,
                    rd.analysis_date,
                    rd.technical_observation,
                    rd.log_analysis,
                    rd.firmware_analysis,
                    rd.analysis_result,
                    rd.recommendation,
                    rd.root_cause,
                    rd.corrective_action,
                    rd.preventive_action
                 FROM smftrs.rd_analyses rd
                 LEFT JOIN smftrs.users u ON u.user_id = rd.analysed_by
                 WHERE rd.failure_id = $1
                 ORDER BY rd.analysis_date DESC NULLS LAST, rd.rd_analysis_id DESC`,
                [failureId]
            );

            const attachmentResult = await pool.query(
                `SELECT
                    a.attachment_id,
                    a.failure_id,
                    a.file_name,
                    a.file_type,
                    a.uploaded_by,
                    u.name AS uploaded_by_name,
                    a.uploaded_at,
                    a.description,
                    a.attachment_category,
                    a.file_path
                 FROM smftrs.failure_attachments a
                 LEFT JOIN smftrs.users u ON u.user_id = a.uploaded_by
                 WHERE a.failure_id = $1
                 ORDER BY a.uploaded_at DESC NULLS LAST, a.attachment_id DESC`,
                [failureId]
            );

            return res.json({
                failureCase: caseResult.rows[0],
                qaInspections: qaResult.rows,
                analyses: analysisResult.rows,
                attachments: attachmentResult.rows.map((attachment) => {
                    const storedPath = getStoredAttachmentPath(
                        attachment.file_path
                    );
                    const metadata = { ...attachment };
                    delete metadata.file_path;

                    return {
                        ...metadata,
                        download_available: Boolean(
                            storedPath && fs.existsSync(storedPath)
                        )
                    };
                })
            });
        } catch (error) {
            console.error("Failed to fetch R&D analysis details:", error);

            return res.status(500).json({
                message: "Failed to fetch R&D analysis details"
            });
        }
    }
);

app.post(
    "/api/rd-analyses",
    authenticateToken,
    requireExistingUser,
    authorizeRoles("R&D", "Admin"),
    async (req, res) => {
        try {
            const {
                failure_id,
                analysis_date,
                technical_observation,
                log_analysis,
                firmware_analysis,
                analysis_result,
                recommendation,
                root_cause,
                corrective_action,
                preventive_action
            } = req.body;

            const failureId = Number(failure_id);
            if (
                !Number.isSafeInteger(failureId) ||
                failureId <= 0 ||
                typeof analysis_date !== "string" ||
                analysis_date.trim() === "" ||
                Number.isNaN(Date.parse(analysis_date)) ||
                typeof analysis_result !== "string" ||
                analysis_result.trim() === "" ||
                analysis_result.trim().length > 100
            ) {
                return res.status(400).json({
                    message: "Failure case, analysis date and an analysis result of 1 to 100 characters are required"
                });
            }

            const textFields = [
                technical_observation,
                log_analysis,
                firmware_analysis,
                recommendation,
                root_cause,
                corrective_action,
                preventive_action
            ];
            if (textFields.some((value) => value != null && typeof value !== "string")) {
                return res.status(400).json({
                    message: "R&D analysis fields must be text"
                });
            }

            const client = await pool.connect();
            let result;
            let routedToQa;
            try {
                await client.query("BEGIN");
                const caseResult = await client.query(
                    `SELECT failure_id, current_status, assigned_to
                     FROM smftrs.failure_cases
                     WHERE failure_id = $1
                     FOR UPDATE`,
                    [failureId]
                );
                if (caseResult.rows.length === 0) {
                    await client.query("ROLLBACK");
                    return res.status(404).json({
                        message: "Failure case not found"
                    });
                }

                if (
                    req.authenticatedRoleName === "R&D" &&
                    (caseResult.rows[0].assigned_to !== req.authenticatedUserId ||
                        !["Assigned to R&D", "Under Investigation"].includes(
                            caseResult.rows[0].current_status
                        ))
                ) {
                    await client.query("ROLLBACK");
                    return res.status(403).json({
                        message: "This case is not assigned to your R&D account"
                    });
                }
                const qaAssignee = await client.query(
                    `SELECT q.inspected_by
                     FROM smftrs.qa_inspections q
                     JOIN smftrs.users u ON u.user_id = q.inspected_by
                     JOIN smftrs.roles r ON r.role_id = u.role_id
                     WHERE q.failure_id = $1
                       AND r.role_name = 'QA/QC'
                       AND u.is_active = true
                     ORDER BY q.inspection_date DESC NULLS LAST, q.qa_inspection_id DESC
                     LIMIT 1`,
                    [failureId]
                );
                if (qaAssignee.rows.length === 0) {
                    await client.query("ROLLBACK");
                    return res.status(409).json({
                        message: "The case has no active QA reviewer to receive the analysis"
                    });
                }
                routedToQa = qaAssignee.rows[0].inspected_by;

                result = await client.query(
                `INSERT INTO smftrs.rd_analyses (
                    failure_id,
                    analysed_by,
                    analysis_date,
                    technical_observation,
                    log_analysis,
                    firmware_analysis,
                    analysis_result,
                    recommendation,
                    root_cause,
                    corrective_action,
                    preventive_action
                )
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
                RETURNING *`,
                [
                    failureId,
                    req.authenticatedUserId,
                    analysis_date,
                    technical_observation ?? null,
                    log_analysis ?? null,
                    firmware_analysis ?? null,
                    analysis_result.trim(),
                    recommendation ?? null,
                    root_cause ?? null,
                    corrective_action ?? null,
                    preventive_action ?? null
                ]
            );
                await client.query(
                    `UPDATE smftrs.failure_cases
                     SET current_status = 'Returned to QA',
                         assigned_to = $2,
                         updated_at = CURRENT_TIMESTAMP
                     WHERE failure_id = $1`,
                    [failureId, routedToQa]
                );
                await client.query(
                    `INSERT INTO smftrs.failure_status_history
                        (failure_id, status, new_status, changed_by, remarks)
                     VALUES ($1, $2, 'Returned to QA', $3, $4)`,
                    [
                        failureId,
                        caseResult.rows[0].current_status,
                        req.authenticatedUserId,
                        `R&D analysis submitted to QA: ${analysis_result.trim()}`
                    ]
                );
                await client.query("COMMIT");
            } catch (error) {
                await client.query("ROLLBACK");
                throw error;
            } finally {
                client.release();
            }

            return res.status(201).json({
                message: "R&D analysis saved and returned to QA successfully",
                assigned_to: routedToQa,
                analysis: result.rows[0]
            });
        } catch (error) {
            console.error("Failed to save R&D analysis:", error);

            return res.status(500).json({
                message: "Failed to save R&D analysis"
            });
        }
    }
);

app.get("/api/root-causes/cases", authenticateToken, async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT
                fc.failure_id,
                fc.failure_case_no,
                fc.meter_id,
                m.meter_serial_no,
                ft.failure_type_name,
                fc.severity,
                fc.current_status,
                latest.root_cause_category AS latest_root_cause_category,
                latest.root_cause_description AS latest_root_cause_description,
                latest.identified_date AS latest_identified_date
             FROM smftrs.failure_cases fc
             LEFT JOIN smftrs.meters m
                ON m.meter_id::text = fc.meter_id
             LEFT JOIN smftrs.failure_types ft
                ON ft.failure_type_id = fc.failure_type_id
             LEFT JOIN LATERAL (
                SELECT root_cause_category, root_cause_description, identified_date
                FROM smftrs.root_causes
                WHERE failure_id = fc.failure_id
                ORDER BY identified_date DESC NULLS LAST, root_cause_id DESC
                LIMIT 1
             ) latest ON true
             ORDER BY fc.failure_id DESC
             LIMIT 100`
        );

        return res.json(result.rows);
    } catch (error) {
        console.error("Failed to fetch root-cause cases:", error);

        return res.status(500).json({
            message: "Failed to fetch cases for root-cause tracking"
        });
    }
});

app.get(
    "/api/root-causes/cases/:failureId",
    authenticateToken,
    async (req, res) => {
        try {
            const failureId = Number(req.params.failureId);
            if (!Number.isSafeInteger(failureId) || failureId <= 0) {
                return res.status(400).json({
                    message: "A valid failure case ID is required"
                });
            }

            const caseResult = await pool.query(
                `SELECT
                    fc.failure_id,
                    fc.failure_case_no,
                    fc.meter_id,
                    m.meter_serial_no,
                    ft.failure_type_name,
                    fc.failure_date,
                    fc.description,
                    fc.severity,
                    fc.current_status,
                    fc.field_location
                 FROM smftrs.failure_cases fc
                 LEFT JOIN smftrs.meters m
                    ON m.meter_id::text = fc.meter_id
                 LEFT JOIN smftrs.failure_types ft
                    ON ft.failure_type_id = fc.failure_type_id
                 WHERE fc.failure_id = $1`,
                [failureId]
            );

            if (caseResult.rows.length === 0) {
                return res.status(404).json({
                    message: "Failure case not found"
                });
            }

            const rootCauseResult = await pool.query(
                `SELECT
                    rc.root_cause_id,
                    rc.failure_id,
                    rc.root_cause_category,
                    rc.root_cause_description,
                    rc.corrective_action,
                    rc.preventive_action,
                    rc.identified_by,
                    u.name AS identified_by_name,
                    rc.identified_date
                 FROM smftrs.root_causes rc
                 LEFT JOIN smftrs.users u ON u.user_id = rc.identified_by
                 WHERE rc.failure_id = $1
                 ORDER BY rc.identified_date DESC NULLS LAST, rc.root_cause_id DESC`,
                [failureId]
            );

            return res.json({
                failureCase: caseResult.rows[0],
                rootCauses: rootCauseResult.rows
            });
        } catch (error) {
            console.error("Failed to fetch root-cause details:", error);

            return res.status(500).json({
                message: "Failed to fetch root-cause details"
            });
        }
    }
);

app.post(
    "/api/root-causes",
    authenticateToken,
    authorizeRoles("R&D", "Admin", "HOD"),
    async (req, res) => {
        try {
            const {
                failure_id,
                root_cause_category,
                root_cause_description,
                corrective_action,
                preventive_action,
                identified_date
            } = req.body;

            const failureId = Number(failure_id);
            if (
                !Number.isSafeInteger(failureId) ||
                failureId <= 0 ||
                typeof root_cause_description !== "string" ||
                root_cause_description.trim() === ""
            ) {
                return res.status(400).json({
                    message: "A valid failure case and root-cause description are required"
                });
            }

            if (
                (root_cause_category != null &&
                    (typeof root_cause_category !== "string" ||
                        root_cause_category.trim().length > 100)) ||
                [corrective_action, preventive_action].some(
                    (value) => value != null && typeof value !== "string"
                ) ||
                (identified_date != null &&
                    (typeof identified_date !== "string" ||
                        identified_date.trim() === "" ||
                        Number.isNaN(Date.parse(identified_date))))
            ) {
                return res.status(400).json({
                    message: "Root-cause category must be at most 100 characters; action fields must be text and the date must be valid"
                });
            }

            const caseResult = await pool.query(
                "SELECT failure_id FROM smftrs.failure_cases WHERE failure_id = $1",
                [failureId]
            );
            if (caseResult.rows.length === 0) {
                return res.status(404).json({
                    message: "Failure case not found"
                });
            }

            const result = await pool.query(
                `INSERT INTO smftrs.root_causes (
                    failure_id,
                    root_cause_category,
                    root_cause_description,
                    corrective_action,
                    preventive_action,
                    identified_by,
                    identified_date
                )
                VALUES ($1, $2, $3, $4, $5, $6, COALESCE($7::timestamptz, CURRENT_TIMESTAMP))
                RETURNING *`,
                [
                    failureId,
                    root_cause_category?.trim() || null,
                    root_cause_description.trim(),
                    corrective_action?.trim() || null,
                    preventive_action?.trim() || null,
                    req.authenticatedUserId,
                    identified_date ?? null
                ]
            );

            return res.status(201).json({
                message: "Root-cause record saved successfully",
                rootCause: result.rows[0]
            });
        } catch (error) {
            console.error("Failed to save root-cause record:", error);

            return res.status(500).json({
                message: "Failed to save root-cause record"
            });
        }
    }
);

app.get("/api/status-tracking/cases", authenticateToken, async (req, res) => {
    try {
        const result = await pool.query(
            `SELECT
                fc.failure_id,
                fc.failure_case_no,
                fc.meter_id,
                m.meter_serial_no,
                ft.failure_type_name,
                fc.severity,
                fc.current_status,
                fc.reported_date
             FROM smftrs.failure_cases fc
             LEFT JOIN smftrs.meters m
                ON m.meter_id::text = fc.meter_id
             LEFT JOIN smftrs.failure_types ft
                ON ft.failure_type_id = fc.failure_type_id
             ORDER BY fc.failure_id DESC
             LIMIT 100`
        );

        return res.json(result.rows);
    } catch (error) {
        console.error("Failed to fetch cases for status tracking:", error);

        return res.status(500).json({
            message: "Failed to fetch cases for status tracking"
        });
    }
});

app.get(
    "/api/status-tracking/cases/:failureId",
    authenticateToken,
    async (req, res) => {
        try {
            const failureId = Number(req.params.failureId);
            if (!Number.isSafeInteger(failureId) || failureId <= 0) {
                return res.status(400).json({
                    message: "A valid failure case ID is required"
                });
            }

            const caseResult = await pool.query(
                `SELECT
                    fc.failure_id,
                    fc.failure_case_no,
                    fc.current_status,
                    fc.updated_at
                 FROM smftrs.failure_cases fc
                 WHERE fc.failure_id = $1`,
                [failureId]
            );

            if (caseResult.rows.length === 0) {
                return res.status(404).json({
                    message: "Failure case not found"
                });
            }

            const historyResult = await pool.query(
                `SELECT
                    h.status_history_id,
                    h.status AS previous_status,
                    h.new_status,
                    h.changed_by,
                    u.name AS changed_by_name,
                    h.changed_at,
                    h.remarks
                 FROM smftrs.failure_status_history h
                 LEFT JOIN smftrs.users u ON u.user_id = h.changed_by
                 WHERE h.failure_id = $1
                 ORDER BY h.changed_at DESC NULLS LAST, h.status_history_id DESC`,
                [failureId]
            );

            return res.json({
                failureCase: caseResult.rows[0],
                history: historyResult.rows
            });
        } catch (error) {
            console.error("Failed to fetch status history:", error);

            return res.status(500).json({
                message: "Failed to fetch status history"
            });
        }
    }
);

app.patch(
    "/api/status-tracking/cases/:failureId",
    authenticateToken,
    authorizeRoles("Admin", "HOD"),
    async (req, res) => {
        const failureId = Number(req.params.failureId);
        const { new_status, remarks } = req.body;
        const allowedStatuses = ["Open", "Under Investigation", "Closed"];

        if (!Number.isSafeInteger(failureId) || failureId <= 0) {
            return res.status(400).json({
                message: "A valid failure case ID is required"
            });
        }

        if (!allowedStatuses.includes(new_status)) {
            return res.status(400).json({
                message: "Status must be Open, Under Investigation or Closed"
            });
        }

        if (remarks != null && typeof remarks !== "string") {
            return res.status(400).json({
                message: "Status remarks must be text"
            });
        }

        const client = await pool.connect();
        try {
            await client.query("BEGIN");

            const caseResult = await client.query(
                `SELECT failure_id, current_status
                 FROM smftrs.failure_cases
                 WHERE failure_id = $1
                 FOR UPDATE`,
                [failureId]
            );

            if (caseResult.rows.length === 0) {
                await client.query("ROLLBACK");
                return res.status(404).json({
                    message: "Failure case not found"
                });
            }

            const previousStatus = caseResult.rows[0].current_status;
            if (previousStatus === new_status) {
                await client.query("ROLLBACK");
                return res.status(409).json({
                    message: "The case already has the selected status"
                });
            }

            const historyResult = await client.query(
                `INSERT INTO smftrs.failure_status_history (
                    failure_id,
                    status,
                    new_status,
                    changed_by,
                    remarks
                )
                VALUES ($1, $2, $3, $4, $5)
                RETURNING status_history_id, failure_id, status, new_status,
                          changed_by, changed_at, remarks`,
                [
                    failureId,
                    previousStatus || new_status,
                    new_status,
                    req.authenticatedUserId,
                    remarks?.trim() || null
                ]
            );

            const updatedCase = await client.query(
                `UPDATE smftrs.failure_cases
                 SET current_status = $2, updated_at = CURRENT_TIMESTAMP
                 WHERE failure_id = $1
                 RETURNING failure_id, failure_case_no, current_status, updated_at`,
                [failureId, new_status]
            );

            await client.query("COMMIT");

            return res.json({
                message: "Failure case status updated successfully",
                failureCase: updatedCase.rows[0],
                history: historyResult.rows[0]
            });
        } catch (error) {
            await client.query("ROLLBACK");
            console.error("Failed to update failure-case status:", error);

            return res.status(500).json({
                message: "Failed to update failure-case status"
            });
        } finally {
            client.release();
        }
    }
);

app.post("/api/login", async (req, res) => {
    try {
        const { employeeId, password } = req.body;

        if (
            employeeId == null ||
            String(employeeId).trim() === "" ||
            typeof password !== "string" ||
            password === ""
        ) {
            return res.status(400).json({
                message: "Employee ID and password are required"
            });
        }

        if (!process.env.JWT_SECRET) {
            return res.status(500).json({
                message: "Login configuration is incomplete"
            });
        }

        const result = await pool.query(
            `SELECT
                u.user_id,
                u.name,
                u.email,
                u.role_id,
                r.role_name,
                u.password_hash,
                u.is_active
             FROM smftrs.users u
             LEFT JOIN smftrs.roles r
                ON u.role_id = r.role_id
             WHERE u.user_id = $1
             LIMIT 1`,
            [String(employeeId).trim()]
        );

        if (result.rows.length === 0) {
            return res.status(401).json({
                message: "Invalid Employee ID or password"
            });
        }

        const user = result.rows[0];

        if (!user.is_active || !user.password_hash) {
            return res.status(401).json({
                message: "Invalid Employee ID or password"
            });
        }

        const passwordMatches = await bcrypt.compare(
            password,
            user.password_hash
        );

        if (!passwordMatches) {
            return res.status(401).json({
                message: "Invalid Employee ID or password"
            });
        }

        const token = jwt.sign(
            {
                userId: user.user_id,
                roleId: user.role_id
            },
            process.env.JWT_SECRET,
            { expiresIn: "1h" }
        );

        return res.json({
            message: "Login successful",
            token,
            user: {
                user_id: user.user_id,
                name: user.name,
                email: user.email,
                role_id: user.role_id,
                role_name: user.role_name
            }
        });
    } catch (error) {
        console.error("Login error:", error.message);

        return res.status(500).json({
            message: "Login failed due to a server error"
        });
    }
});

app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});