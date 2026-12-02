const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const net = require("node:net");
const path = require("node:path");
const { after, before, test } = require("node:test");
const dotenv = require("dotenv");
const jwt = require("jsonwebtoken");

const backendDirectory = path.resolve(__dirname, "..");
dotenv.config({ path: path.join(backendDirectory, ".env") });
const pool = require(path.join(backendDirectory, "db"));

const protectedReadPaths = [
    "/api/db-test",
    "/api/dashboard-summary",
    "/api/reports-summary",
    "/api/meters",
    "/api/failure-categories",
    "/api/failure-types",
    "/api/failure-cases",
    "/api/qa-inspections/cases",
    "/api/rd-analyses/cases",
    "/api/root-causes/cases",
    "/api/status-tracking/cases"
];

let serverProcess;
let baseUrl;
let authorizationHeader;
let missingUserToken;
let missingFailureId;
let roleAuthorizationHeaders = {};
let failureId;
let rdUserId;
let rdSubmittedFailureId;
let startupOutput = "";

async function getAvailablePort() {
    const portServer = net.createServer();
    portServer.listen(0, "127.0.0.1");
    await once(portServer, "listening");
    const { port } = portServer.address();
    await new Promise((resolve, reject) => {
        portServer.close((error) => (error ? reject(error) : resolve()));
    });
    return port;
}

async function waitForServer() {
    const deadline = Date.now() + 15000;

    while (Date.now() < deadline) {
        if (serverProcess.exitCode !== null) {
            throw new Error(
                `Test server exited during startup.\n${startupOutput}`
            );
        }

        try {
            const response = await fetch(`${baseUrl}/`);
            if (response.ok) {
                return;
            }
        } catch {
            await new Promise((resolve) => setTimeout(resolve, 100));
        }
    }

    throw new Error(`Test server did not start in time.\n${startupOutput}`);
}

before(async () => {
    if (!process.env.JWT_SECRET) {
        throw new Error("JWT_SECRET must be configured to run API tests");
    }

    const userResult = await pool.query(
        `SELECT DISTINCT ON (r.role_name) u.user_id, r.role_name
         FROM smftrs.users u
         JOIN smftrs.roles r ON r.role_id = u.role_id
         WHERE r.role_name = ANY($1::text[])
           AND u.is_active = true
         ORDER BY r.role_name, u.user_id`,
        [["Admin", "Field Executive", "QA/QC", "R&D"]]
    );
    const userIdsByRole = new Map(
        userResult.rows.map((row) => [row.role_name, row.user_id])
    );
    rdUserId = userIdsByRole.get("R&D");
    for (const roleName of ["Admin", "Field Executive", "QA/QC", "R&D"]) {
        const userId = userIdsByRole.get(roleName);
        if (!userId) {
            throw new Error(`API tests require an active ${roleName} account`);
        }
        roleAuthorizationHeaders[roleName] = `Bearer ${jwt.sign(
            { userId },
            process.env.JWT_SECRET,
            { expiresIn: "5m" }
        )}`;
    }

    const caseResult = await pool.query(
        "SELECT failure_id FROM smftrs.failure_cases ORDER BY failure_id DESC LIMIT 1"
    );
    if (caseResult.rows.length === 0) {
        throw new Error("API tests require an existing failure case");
    }
    const missingCaseResult = await pool.query(
        `SELECT candidate.failure_id
         FROM generate_series(2147483647, 2147483600, -1) AS candidate(failure_id)
         WHERE NOT EXISTS (
             SELECT 1
             FROM smftrs.failure_cases fc
             WHERE fc.failure_id = candidate.failure_id
         )
         LIMIT 1`
    );
    if (missingCaseResult.rows.length === 0) {
        throw new Error("Could not find a non-existent failure case ID for API tests");
    }
    missingFailureId = missingCaseResult.rows[0].failure_id;

    authorizationHeader = roleAuthorizationHeaders["Field Executive"];
    const missingUserResult = await pool.query(
        `SELECT candidate.user_id
         FROM generate_series(2147483647, 2147483600, -1) AS candidate(user_id)
         WHERE NOT EXISTS (
             SELECT 1
             FROM smftrs.users u
             WHERE u.user_id = candidate.user_id
         )
         LIMIT 1`
    );
    if (missingUserResult.rows.length === 0) {
        throw new Error("Could not find a non-existent user ID for auth tests");
    }
    missingUserToken = `Bearer ${jwt.sign(
        { userId: missingUserResult.rows[0].user_id },
        process.env.JWT_SECRET,
        { expiresIn: "5m" }
    )}`;
    failureId = caseResult.rows[0].failure_id;
    const submittedRdCaseResult = await pool.query(
        `SELECT fc.failure_id
         FROM smftrs.failure_cases fc
         WHERE EXISTS (
             SELECT 1
             FROM smftrs.rd_analyses rd
             WHERE rd.failure_id = fc.failure_id
               AND rd.analysed_by = $1
         )
           AND fc.current_status = 'Returned to QA'
         ORDER BY fc.failure_id DESC
         LIMIT 1`,
        [rdUserId]
    );
    rdSubmittedFailureId = submittedRdCaseResult.rows[0]?.failure_id || null;
    const port = await getAvailablePort();
    baseUrl = `http://127.0.0.1:${port}`;
    serverProcess = spawn(process.execPath, ["server.js"], {
        cwd: backendDirectory,
        env: { ...process.env, PORT: String(port) },
        stdio: ["ignore", "pipe", "pipe"]
    });

    serverProcess.stdout.setEncoding("utf8");
    serverProcess.stderr.setEncoding("utf8");
    serverProcess.stdout.on("data", (chunk) => {
        startupOutput = `${startupOutput}${chunk}`.slice(-4000);
    });
    serverProcess.stderr.on("data", (chunk) => {
        startupOutput = `${startupOutput}${chunk}`.slice(-4000);
    });

    await waitForServer();
});

after(async () => {
    if (serverProcess && serverProcess.exitCode === null) {
        serverProcess.kill();
        await Promise.race([
            once(serverProcess, "exit"),
            new Promise((resolve) => setTimeout(resolve, 3000))
        ]);
    }

    await pool.end();
});

test("public health check works and login remains public", async () => {
    const healthResponse = await fetch(`${baseUrl}/`);
    assert.equal(healthResponse.status, 200);

    const loginResponse = await fetch(`${baseUrl}/api/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({})
    });
    assert.equal(loginResponse.status, 400);
});

test("failure status constraint includes QA workflow routes", async () => {
    const result = await pool.query(
        `SELECT pg_get_constraintdef(oid) AS definition
         FROM pg_constraint
         WHERE conrelid = 'smftrs.failure_cases'::regclass
           AND conname = 'chk_failure_status'`
    );
    assert.equal(result.rows.length, 1);
    for (const status of [
        "Returned to Field",
        "Assigned to R&D",
        "Returned to QA"
    ]) {
        assert.ok(
            result.rows[0].definition.includes(status),
            `The failure status constraint should permit ${status}`
        );
    }
});

test("protected API reads reject missing and invalid tokens", async () => {
    for (const route of protectedReadPaths) {
        const missingTokenResponse = await fetch(`${baseUrl}${route}`);
        assert.equal(
            missingTokenResponse.status,
            401,
            `${route} should reject a missing token`
        );

        const invalidTokenResponse = await fetch(`${baseUrl}${route}`, {
            headers: { Authorization: "Bearer invalid.token.value" }
        });
        assert.equal(
            invalidTokenResponse.status,
            401,
            `${route} should reject an invalid token`
        );
    }

    const deletedUserResponse = await fetch(
        `${baseUrl}/api/dashboard-summary`,
        { headers: { Authorization: missingUserToken } }
    );
    assert.equal(deletedUserResponse.status, 401);
});

test("authenticated read endpoints return valid responses", async () => {
    const fieldExecutiveReadPaths = protectedReadPaths.filter(
        (route) =>
            !["/api/qa-inspections/cases", "/api/rd-analyses/cases"].includes(
                route
            )
    );
    for (const route of fieldExecutiveReadPaths) {
        const response = await fetch(`${baseUrl}${route}`, {
            headers: { Authorization: authorizationHeader }
        });
        assert.equal(response.status, 200, `${route} should be readable`);

        const data = await response.json();
        if (route === "/api/reports-summary") {
            assert.equal(Number.isInteger(data.total_cases), true);
            assert.equal(Array.isArray(data.status_breakdown), true);
            assert.equal(Array.isArray(data.severity_breakdown), true);
            assert.equal(Array.isArray(data.category_breakdown), true);
            assert.equal(Array.isArray(data.monthly_trend), true);
            assert.equal(Array.isArray(data.workflow_coverage), true);
        } else if (route === "/api/dashboard-summary") {
            assert.equal(Number.isInteger(data.total_cases), true);
        } else if (route !== "/api/db-test") {
            assert.equal(Array.isArray(data), true, `${route} should return a list`);
        }
    }

    const qaCasesResponse = await fetch(
        `${baseUrl}/api/qa-inspections/cases`,
        { headers: { Authorization: roleAuthorizationHeaders["QA/QC"] } }
    );
    assert.equal(qaCasesResponse.status, 200);
    const qaCases = await qaCasesResponse.json();
    assert.equal(Array.isArray(qaCases), true);

    const rdCasesResponse = await fetch(
        `${baseUrl}/api/rd-analyses/cases`,
        { headers: { Authorization: roleAuthorizationHeaders["R&D"] } }
    );
    assert.equal(rdCasesResponse.status, 200);
    const rdCases = await rdCasesResponse.json();
    assert.equal(Array.isArray(rdCases), true);

    const assigneesResponse = await fetch(
        `${baseUrl}/api/workflow-assignees`,
        { headers: { Authorization: roleAuthorizationHeaders["QA/QC"] } }
    );
    assert.equal(assigneesResponse.status, 200);
    assert.equal(Array.isArray(await assigneesResponse.json()), true);

    const usersResponse = await fetch(`${baseUrl}/api/admin/users`, {
        headers: { Authorization: roleAuthorizationHeaders.Admin }
    });
    assert.equal(usersResponse.status, 200);
    const usersData = await usersResponse.json();
    assert.equal(Array.isArray(usersData.users), true);
    assert.equal(
        usersData.users.every((user) => !("password_hash" in user)),
        true
    );

    for (const route of [
        `/api/failure-cases/${failureId}/attachments`,
        `/api/root-causes/cases/${failureId}`,
        `/api/status-tracking/cases/${failureId}`
    ]) {
        const response = await fetch(`${baseUrl}${route}`, {
            headers: { Authorization: authorizationHeader }
        });
        assert.equal(response.status, 200, `${route} should be readable`);
    }

    const qaDetailsResponse = await fetch(
        `${baseUrl}/api/qa-inspections/cases/${failureId}`,
        { headers: { Authorization: roleAuthorizationHeaders["QA/QC"] } }
    );
    assert.equal(qaDetailsResponse.status, 200);
    const qaDetails = await qaDetailsResponse.json();
    assert.equal(Array.isArray(qaDetails.inspections), true);
    assert.equal(Array.isArray(qaDetails.rdAnalyses), true);
    assert.equal(Array.isArray(qaDetails.statusHistory), true);
    assert.equal(Array.isArray(qaDetails.attachments), true);
    assert.equal(
        qaDetails.attachments.every((attachment) => !("file_path" in attachment)),
        true
    );

    if (rdCases.length > 0) {
        const rdDetailsResponse = await fetch(
            `${baseUrl}/api/rd-analyses/cases/${rdCases[0].failure_id}`,
            { headers: { Authorization: roleAuthorizationHeaders["R&D"] } }
        );
        assert.equal(rdDetailsResponse.status, 200);
        const rdDetails = await rdDetailsResponse.json();
        assert.equal(Array.isArray(rdDetails.analyses), true);
        assert.equal(Array.isArray(rdDetails.attachments), true);
        assert.equal(
            rdDetails.attachments.every((attachment) => !("file_path" in attachment)),
            true
        );
    }

});

test("R&D users can revisit their submitted analyses read-only", async (t) => {
    if (!rdSubmittedFailureId) {
        t.skip("No case with an analysis authored by the active R&D test user");
        return;
    }

    const listResponse = await fetch(`${baseUrl}/api/rd-analyses/cases`, {
        headers: { Authorization: roleAuthorizationHeaders["R&D"] }
    });
    assert.equal(listResponse.status, 200);
    const cases = await listResponse.json();
    assert.ok(
        cases.some((item) => item.failure_id === rdSubmittedFailureId),
        "The R&D user's submitted case should remain in their case list"
    );

    const detailsResponse = await fetch(
        `${baseUrl}/api/rd-analyses/cases/${rdSubmittedFailureId}`,
        { headers: { Authorization: roleAuthorizationHeaders["R&D"] } }
    );
    assert.equal(detailsResponse.status, 200);
    const details = await detailsResponse.json();
    assert.equal(Array.isArray(details.analyses), true);
    assert.ok(details.analyses.length > 0);

    const qaDetailsResponse = await fetch(
        `${baseUrl}/api/qa-inspections/cases/${rdSubmittedFailureId}`,
        { headers: { Authorization: roleAuthorizationHeaders["QA/QC"] } }
    );
    assert.equal(qaDetailsResponse.status, 200);
    const qaDetails = await qaDetailsResponse.json();
    assert.equal(Array.isArray(qaDetails.rdAnalyses), true);
    assert.ok(qaDetails.rdAnalyses.length > 0);

    const reportCasesResponse = await fetch(
        `${baseUrl}/api/reports/cases`,
        { headers: { Authorization: roleAuthorizationHeaders["R&D"] } }
    );
    assert.equal(reportCasesResponse.status, 200);
    const reportData = await reportCasesResponse.json();
    assert.ok(
        reportData.cases.some(
            (item) => item.failure_id === rdSubmittedFailureId &&
                item.rd_findings?.length > 0
        )
    );

    const csvResponse = await fetch(
        `${baseUrl}/api/reports/export?format=csv`,
        { headers: { Authorization: roleAuthorizationHeaders["R&D"] } }
    );
    assert.equal(csvResponse.status, 200);
    assert.match(
        csvResponse.headers.get("content-type"),
        /text\/csv/i
    );
    const csv = await csvResponse.text();
    assert.match(csv, /R&D Findings/);
    assert.match(csv, /Status History/);
    const submittedCase = reportData.cases.find(
        (item) => item.failure_id === rdSubmittedFailureId
    );
    assert.ok(csv.includes(submittedCase.failure_case_no));

    const pdfResponse = await fetch(
        `${baseUrl}/api/reports/export?format=pdf`,
        { headers: { Authorization: roleAuthorizationHeaders["R&D"] } }
    );
    assert.equal(pdfResponse.status, 200);
    assert.match(pdfResponse.headers.get("content-type"), /application\/pdf/i);
    const pdf = Buffer.from(await pdfResponse.arrayBuffer());
    assert.equal(pdf.subarray(0, 5).toString("ascii"), "%PDF-");
});

test("authenticated invalid input is rejected without creating records", async () => {
    const missingSeverityResponse = await fetch(
        `${baseUrl}/api/failure-cases`,
        {
            method: "POST",
            headers: {
                Authorization: authorizationHeader,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                meter_id: "1",
                failure_category_id: 1,
                failure_type_id: 1,
                failure_date: "2026-10-31",
                description: "Validation-only request"
            })
        }
    );
    assert.equal(missingSeverityResponse.status, 400);
    const missingSeverityData = await missingSeverityResponse.json();
    assert.match(missingSeverityData.message, /severity/i);

    const invalidFailureResponse = await fetch(
        `${baseUrl}/api/failure-cases`,
        {
            method: "POST",
            headers: {
                Authorization: authorizationHeader,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({})
        }
    );
    assert.equal(invalidFailureResponse.status, 400);
    const invalidFailureData = await invalidFailureResponse.json();
    assert.match(invalidFailureData.message, /meter/i);
    assert.match(invalidFailureData.message, /failure category/i);
    assert.match(invalidFailureData.message, /failure type/i);
    assert.match(invalidFailureData.message, /failure date/i);
    assert.match(invalidFailureData.message, /failure description/i);

    const invalidNewMeterResponse = await fetch(
        `${baseUrl}/api/failure-cases`,
        {
            method: "POST",
            headers: {
                Authorization: authorizationHeader,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                new_meter: {
                    meter_serial_no: "",
                    meter_type: "Test meter"
                },
                failure_category_id: 1,
                failure_type_id: 1,
                failure_date: "2026-10-31",
                description: "Validation-only request"
            })
        }
    );
    assert.equal(invalidNewMeterResponse.status, 400);

    const invalidMeterUpdateResponse = await fetch(
        `${baseUrl}/api/failure-cases`,
        {
            method: "POST",
            headers: {
                Authorization: authorizationHeader,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                meter_id: "1",
                meter_updates: {
                    meter_serial_no: ""
                },
                failure_category_id: 1,
                failure_type_id: 1,
                failure_date: "2026-10-31",
                description: "Validation-only request"
            })
        }
    );
    assert.equal(invalidMeterUpdateResponse.status, 400);

    const invalidAttachmentResponse = await fetch(
        `${baseUrl}/api/failure-cases/not-a-number/attachments`,
        {
            headers: { Authorization: authorizationHeader }
        }
    );
    assert.equal(invalidAttachmentResponse.status, 400);

    const unsupportedFile = new FormData();
    unsupportedFile.append(
        "file",
        new Blob(["unsupported test content"], { type: "text/plain" }),
        "test.txt"
    );
    const unsupportedFileResponse = await fetch(
        `${baseUrl}/api/failure-cases/${failureId}/attachments`,
        {
            method: "POST",
            headers: { Authorization: authorizationHeader },
            body: unsupportedFile
        }
    );
    assert.equal(unsupportedFileResponse.status, 400);

    const invalidSignature = new FormData();
    invalidSignature.append(
        "file",
        new Blob(["not a JPEG"], { type: "image/jpeg" }),
        "test.jpg"
    );
    const invalidSignatureResponse = await fetch(
        `${baseUrl}/api/failure-cases/${failureId}/attachments`,
        {
            method: "POST",
            headers: { Authorization: authorizationHeader },
            body: invalidSignature
        }
    );
    assert.equal(invalidSignatureResponse.status, 400);
});

test("QA result accepts detailed text without writing an inspection", async () => {
    const response = await fetch(`${baseUrl}/api/qa-inspections`, {
        method: "POST",
        headers: {
            Authorization: roleAuthorizationHeaders["QA/QC"],
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            failure_id: missingFailureId,
            inspection_date: new Date().toISOString(),
            qa_result: Array(71).fill("finding").join(" ")
        })
    });

    assert.equal(response.status, 404);
    const data = await response.json();
    assert.match(data.message, /case not found/i);
});

test("established role restrictions deny Field Executive write attempts", async () => {
    const roleRestrictedRequests = [
        {
            route: "/api/qa-inspections",
            method: "POST"
        },
        {
            route: "/api/rd-analyses",
            method: "POST"
        },
        {
            route: "/api/root-causes",
            method: "POST"
        },
        {
            route: "/api/status-tracking/cases/1",
            method: "PATCH"
        }
    ];

    for (const request of roleRestrictedRequests) {
        const response = await fetch(`${baseUrl}${request.route}`, {
            method: request.method,
            headers: {
                Authorization: authorizationHeader,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({})
        });
        assert.equal(
            response.status,
            403,
            `${request.method} ${request.route} should deny Field Executive`
        );
    }

    const userManagementResponse = await fetch(`${baseUrl}/api/admin/users`, {
        headers: { Authorization: authorizationHeader }
    });
    assert.equal(userManagementResponse.status, 403);

    const closeWithoutRemarksResponse = await fetch(
        `${baseUrl}/api/qa-inspections/cases/${failureId}/decision`,
        {
            method: "POST",
            headers: {
                Authorization: roleAuthorizationHeaders["QA/QC"],
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                action: "close",
                reason: "API validation test",
                remarks: ""
            })
        }
    );
    assert.equal(closeWithoutRemarksResponse.status, 400);
});
