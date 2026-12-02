import { useEffect, useState } from "react";
import "./App.css";
import UserManagement from "./UserManagement";
import { API_BASE_URL } from "./api";

function formatDisplayDate(value) {
  if (!value) {
    return "—";
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? String(value)
    : date.toLocaleDateString();
}

function createEmptyMeterDetails() {
  return {
    meter_serial_no: "",
    meter_category: "",
    meter_type: "",
    manufacturing_date: "",
    firmware_version: "",
    utility: "",
    location: "",
    installation_date: "",
    package_no: "",
    project_code: ""
  };
}

function App() {
  const [employeeId, setEmployeeId] = useState("");
  const [password, setPassword] = useState("");
  const [currentUser, setCurrentUser] = useState(null);
  const [token, setToken] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [selectedMenu, setSelectedMenu] = useState("Dashboard");
  const [dashboardSummary, setDashboardSummary] = useState(null);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summaryError, setSummaryError] = useState("");
  const [summaryRefreshKey, setSummaryRefreshKey] = useState(0);
  const [workflowDashboard, setWorkflowDashboard] = useState(null);
  const [workflowDashboardLoading, setWorkflowDashboardLoading] = useState(false);
  const [workflowDashboardError, setWorkflowDashboardError] = useState("");
  const [failureCases, setFailureCases] = useState([]);
  const [meters, setMeters] = useState([]);
  const [failureCategories, setFailureCategories] = useState([]);
  const [failureTypes, setFailureTypes] = useState([]);
  const [reportsLoading, setReportsLoading] = useState(false);
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [reportError, setReportError] = useState("");
  const [reportNotice, setReportNotice] = useState("");
  const [failureFormOpen, setFailureFormOpen] = useState(false);
  const [failureFormStep, setFailureFormStep] = useState(1);
  const [editExistingMeter, setEditExistingMeter] = useState(false);
  const [failureEvidenceFiles, setFailureEvidenceFiles] = useState([]);
  const [reportsRefreshKey, setReportsRefreshKey] = useState(0);
  const [attachmentCaseId, setAttachmentCaseId] = useState("");
  const [attachments, setAttachments] = useState([]);
  const [attachmentsLoading, setAttachmentsLoading] = useState(false);
  const [attachmentSubmitting, setAttachmentSubmitting] = useState(false);
  const [attachmentDownloadingId, setAttachmentDownloadingId] = useState(null);
  const [attachmentError, setAttachmentError] = useState("");
  const [qaAttachmentError, setQaAttachmentError] = useState("");
  const [qaEvidenceFile, setQaEvidenceFile] = useState(null);
  const [qaEvidenceDescription, setQaEvidenceDescription] = useState("");
  const [qaEvidenceSubmitting, setQaEvidenceSubmitting] = useState(false);
  const [attachmentPreview, setAttachmentPreview] = useState(null);
  const [attachmentNotice, setAttachmentNotice] = useState("");
  const [attachmentRefreshKey, setAttachmentRefreshKey] = useState(0);
  const [attachmentForm, setAttachmentForm] = useState({
    file: null,
    attachment_category: "",
    description: ""
  });
  const [reportsSummary, setReportsSummary] = useState(null);
  const [reportCases, setReportCases] = useState([]);
  const [reportsPageLoading, setReportsPageLoading] = useState(false);
  const [reportsPageError, setReportsPageError] = useState("");
  const [reportsPageRefreshKey, setReportsPageRefreshKey] = useState(0);
  const [qaCases, setQaCases] = useState([]);
  const [qaSelectedCaseId, setQaSelectedCaseId] = useState("");
  const [qaDetails, setQaDetails] = useState(null);
  const [qaLoading, setQaLoading] = useState(false);
  const [qaDetailsLoading, setQaDetailsLoading] = useState(false);
  const [qaSubmitting, setQaSubmitting] = useState(false);
  const [qaError, setQaError] = useState("");
  const [qaNotice, setQaNotice] = useState("");
  const [qaCasesRefreshKey, setQaCasesRefreshKey] = useState(0);
  const [qaDetailsRefreshKey, setQaDetailsRefreshKey] = useState(0);
  const [rdAttachmentError, setRdAttachmentError] = useState("");
  const [qaAssignees, setQaAssignees] = useState([]);
  const [qaDecisionSubmitting, setQaDecisionSubmitting] = useState(false);
  const [qaDecisionForm, setQaDecisionForm] = useState({
    action: "",
    reason: "",
    remarks: "",
    target_user_id: ""
  });
  const [fieldUpdateCaseId, setFieldUpdateCaseId] = useState("");
  const [fieldUpdateSubmitting, setFieldUpdateSubmitting] = useState(false);
  const [fieldUpdateError, setFieldUpdateError] = useState("");
  const [fieldUpdateNotice, setFieldUpdateNotice] = useState("");
  const [fieldUpdateForm, setFieldUpdateForm] = useState({
    field_location: "",
    description: "",
    smart_app_data_downloaded: false,
    meter_condition: "",
    meter_connection_condition: ""
  });
  const [rdCases, setRdCases] = useState([]);
  const [rdSelectedCaseId, setRdSelectedCaseId] = useState("");
  const [rdDetails, setRdDetails] = useState(null);
  const [rdLoading, setRdLoading] = useState(false);
  const [rdDetailsLoading, setRdDetailsLoading] = useState(false);
  const [rdSubmitting, setRdSubmitting] = useState(false);
  const [rdError, setRdError] = useState("");
  const [rdNotice, setRdNotice] = useState("");
  const [rdCasesRefreshKey, setRdCasesRefreshKey] = useState(0);
  const [rdDetailsRefreshKey, setRdDetailsRefreshKey] = useState(0);
  const [rootCases, setRootCases] = useState([]);
  const [rootSelectedCaseId, setRootSelectedCaseId] = useState("");
  const [rootDetails, setRootDetails] = useState(null);
  const [rootLoading, setRootLoading] = useState(false);
  const [rootDetailsLoading, setRootDetailsLoading] = useState(false);
  const [rootSubmitting, setRootSubmitting] = useState(false);
  const [rootError, setRootError] = useState("");
  const [rootNotice, setRootNotice] = useState("");
  const [rootCasesRefreshKey, setRootCasesRefreshKey] = useState(0);
  const [rootDetailsRefreshKey, setRootDetailsRefreshKey] = useState(0);
  const [statusCases, setStatusCases] = useState([]);
  const [statusSelectedCaseId, setStatusSelectedCaseId] = useState("");
  const [statusDetails, setStatusDetails] = useState(null);
  const [statusLoading, setStatusLoading] = useState(false);
  const [statusDetailsLoading, setStatusDetailsLoading] = useState(false);
  const [statusSubmitting, setStatusSubmitting] = useState(false);
  const [statusError, setStatusError] = useState("");
  const [statusNotice, setStatusNotice] = useState("");
  const [statusCasesRefreshKey, setStatusCasesRefreshKey] = useState(0);
  const [statusDetailsRefreshKey, setStatusDetailsRefreshKey] = useState(0);
  const [statusForm, setStatusForm] = useState({
    new_status: "",
    remarks: ""
  });
  const [rootForm, setRootForm] = useState({
    root_cause_category: "",
    root_cause_description: "",
    corrective_action: "",
    preventive_action: ""
  });
  const [rdForm, setRdForm] = useState({
    analysis_date: "",
    technical_observation: "",
    log_analysis: "",
    firmware_analysis: "",
    analysis_result: "",
    recommendation: "",
    root_cause: "",
    corrective_action: "",
    preventive_action: ""
  });
  const [qaForm, setQaForm] = useState({
    inspection_date: "",
    physical_condition: "",
    wiring_condition: "",
    power_supply_status: "",
    observations: "",
    qa_result: "",
    remarks: "",
    hes_bcs_finding: ""
  });
  const [failureForm, setFailureForm] = useState({
    meter_mode: "existing",
    meter_id: "",
    new_meter: createEmptyMeterDetails(),
    failure_category_id: "",
    failure_type_id: "",
    failure_date: "",
    field_location: "",
    description: "",
    severity: "",
    smart_app_data_downloaded: "false",
    meter_condition: "",
    meter_connection_condition: ""
  });
  const meterDetailFields = [
    ["meter_serial_no", "Meter serial number", "text", 50],
    ["meter_category", "Meter category", "text", 50],
    ["meter_type", "Meter type", "text", 50],
    ["utility", "Utility", "text", 250],
    ["package_no", "Package number", "text", 100],
    ["project_code", "Project code", "text", 100],
    ["location", "Meter location", "text", 250],
    ["firmware_version", "Firmware version", "text", 50],
    ["manufacturing_date", "Manufacturing date", "date"],
    ["installation_date", "Installation date", "date"]
  ];

  useEffect(() => {
    const previewUrl = attachmentPreview?.url;
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [attachmentPreview?.url]);

  useEffect(() => {
    if (!currentUser || !token) {
      return;
    }

    const controller = new AbortController();

    async function loadDashboardSummary() {
      setSummaryLoading(true);
      setSummaryError("");

      try {
        const response = await fetch(
          `${API_BASE_URL}/api/dashboard-summary`,
          {
            headers: { Authorization: `Bearer ${token}` },
            signal: controller.signal
          }
        );

        let data;
        try {
          data = await response.json();
        } catch {
          throw new Error("Dashboard API returned an invalid response.");
        }

        if (!response.ok) {
          throw new Error(data.message || "Failed to load dashboard summary.");
        }

        const countFields = [
          "total_cases",
          "open_cases",
          "under_investigation_cases",
          "closed_cases"
        ];
        const hasValidCounts = countFields.every(
          (field) =>
            Number.isInteger(data[field]) &&
            data[field] >= 0
        );

        if (!hasValidCounts) {
          throw new Error("Dashboard API returned invalid case counts.");
        }

        setDashboardSummary(data);
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("Dashboard summary error:", error);
          setDashboardSummary(null);
          setSummaryError(error.message || "Unable to load dashboard summary.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setSummaryLoading(false);
        }
      }
    }

    loadDashboardSummary();

    return () => controller.abort();
  }, [currentUser, token, summaryRefreshKey]);

  useEffect(() => {
    if (selectedMenu !== "Dashboard" || !token) {
      return;
    }

    const controller = new AbortController();
    async function loadWorkflowDashboard() {
      setWorkflowDashboardLoading(true);
      setWorkflowDashboardError("");

      try {
        const response = await fetch(
          `${API_BASE_URL}/api/workflow-dashboard`,
          {
            headers: { Authorization: `Bearer ${token}` },
            signal: controller.signal
          }
        );
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Failed to load your dashboard.");
        }

        setWorkflowDashboard(data);
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("Workflow dashboard error:", error);
          setWorkflowDashboard(null);
          setWorkflowDashboardError(
            error.message || "Unable to load role-based dashboard counts."
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setWorkflowDashboardLoading(false);
        }
      }
    }

    loadWorkflowDashboard();
    return () => controller.abort();
  }, [selectedMenu, token, summaryRefreshKey]);

  useEffect(() => {
    if (!["Dashboard", "Reports"].includes(selectedMenu) || !token) {
      return;
    }

    const controller = new AbortController();

    async function loadReportsSummary() {
      setReportsPageLoading(true);
      setReportsPageError("");

      try {
        const [summaryResponse, casesResponse] = await Promise.all([
          fetch(`${API_BASE_URL}/api/reports-summary`, {
            headers: { Authorization: `Bearer ${token}` },
            signal: controller.signal
          }),
          fetch(`${API_BASE_URL}/api/reports/cases`, {
            headers: { Authorization: `Bearer ${token}` },
            signal: controller.signal
          })
        ]);

        let data;
        let caseData;
        try {
          [data, caseData] = await Promise.all([
            summaryResponse.json(),
            casesResponse.json()
          ]);
        } catch {
          throw new Error("The reports API returned an invalid response.");
        }

        if (!summaryResponse.ok) {
          throw new Error(data.message || "Failed to load failure reports.");
        }
        if (!casesResponse.ok) {
          throw new Error(
            caseData.message || "Failed to load the detailed report matrix."
          );
        }

        const breakdownFields = [
          "status_breakdown",
          "severity_breakdown",
          "category_breakdown",
          "workflow_coverage"
        ];
        const hasValidBreakdowns = breakdownFields.every(
          (field) =>
            Array.isArray(data[field]) &&
            data[field].every(
              (item) =>
                typeof item.label === "string" &&
                Number.isInteger(item.count) &&
                item.count >= 0
            )
        );
        const hasValidMonthlyTrend =
          hasValidBreakdowns &&
          Array.isArray(data.monthly_trend) &&
          data.monthly_trend.every(
            (item) =>
              typeof item.month === "string" &&
              /^\d{4}-\d{2}$/.test(item.month) &&
              Number.isInteger(item.count) &&
              item.count >= 0
          );

        if (
          !Number.isInteger(data.total_cases) ||
          data.total_cases < 0 ||
          !hasValidMonthlyTrend
        ) {
          throw new Error("The reports API returned incomplete report data.");
        }

        setReportsSummary(data);
        setReportCases(
          Array.isArray(caseData.cases) ? caseData.cases : []
        );
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("Failure reports summary error:", error);
          setReportsSummary(null);
          setReportCases([]);
          setReportsPageError(error.message || "Unable to load failure reports.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setReportsPageLoading(false);
        }
      }
    }

    loadReportsSummary();

    return () => controller.abort();
  }, [selectedMenu, token, reportsPageRefreshKey]);

  useEffect(() => {
    if (selectedMenu !== "Failure Reports" || !token) {
      return;
    }

    const controller = new AbortController();

    async function loadFailureReportData() {
      setReportsLoading(true);
      setReportError("");

      try {
        const endpoints = [
          currentUser.role_name === "Field Executive"
            ? "/api/field-cases"
            : "/api/failure-cases",
          "/api/meters",
          "/api/failure-categories",
          "/api/failure-types"
        ];
        const responses = await Promise.all(
          endpoints.map((endpoint) =>
            fetch(`${API_BASE_URL}${endpoint}`, {
              headers: { Authorization: `Bearer ${token}` },
              signal: controller.signal
            })
          )
        );
        const results = await Promise.all(
          responses.map(async (response) => {
            let data;
            try {
              data = await response.json();
            } catch {
              throw new Error("A Failure Reports API returned an invalid response.");
            }

            if (!response.ok) {
              throw new Error(data.message || "Failed to load Failure Reports data.");
            }
            if (!Array.isArray(data)) {
              throw new Error("A Failure Reports API returned an unexpected response.");
            }

            return data;
          })
        );

        setFailureCases(results[0]);
        setMeters(results[1]);
        setFailureCategories(results[2]);
        setFailureTypes(results[3]);
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("Failure Reports load error:", error);
          setReportError(error.message || "Unable to load Failure Reports data.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setReportsLoading(false);
        }
      }
    }

    loadFailureReportData();

    return () => controller.abort();
  }, [selectedMenu, reportsRefreshKey, token, currentUser?.role_name]);

  useEffect(() => {
    if (
      selectedMenu !== "Failure Reports" ||
      !attachmentCaseId ||
      !token
    ) {
      return;
    }

    const controller = new AbortController();

    async function loadAttachments() {
      setAttachmentsLoading(true);
      setAttachmentError("");

      try {
        const response = await fetch(
          `${API_BASE_URL}/api/failure-cases/${attachmentCaseId}/attachments`,
          {
            headers: { Authorization: `Bearer ${token}` },
            signal: controller.signal
          }
        );

        let data;
        try {
          data = await response.json();
        } catch {
          throw new Error("The attachments API returned an invalid response.");
        }

        if (!response.ok) {
          throw new Error(data.message || "Failed to load attachments.");
        }
        if (!Array.isArray(data)) {
          throw new Error("The attachments API returned an unexpected response.");
        }

        setAttachments(data);
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("Failure attachments load error:", error);
          setAttachments([]);
          setAttachmentError(error.message || "Unable to load attachments.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setAttachmentsLoading(false);
        }
      }
    }

    loadAttachments();

    return () => controller.abort();
  }, [selectedMenu, attachmentCaseId, token, attachmentRefreshKey]);

  useEffect(() => {
    if (selectedMenu !== "QA Inspection" || !token) {
      return;
    }

    const controller = new AbortController();

    async function loadQaCases() {
      setQaLoading(true);
      setQaError("");

      try {
        const response = await fetch(
          `${API_BASE_URL}/api/qa-inspections/cases`,
          {
            headers: { Authorization: `Bearer ${token}` },
            signal: controller.signal
          }
        );

        let data;
        try {
          data = await response.json();
        } catch {
          throw new Error("The QA cases API returned an invalid response.");
        }

        if (!response.ok) {
          throw new Error(data.message || "Failed to load cases for QA inspection.");
        }
        if (!Array.isArray(data)) {
          throw new Error("The QA cases API returned an unexpected response.");
        }

        setQaCases(data);
        setQaSelectedCaseId((selectedId) => {
          if (data.some((item) => String(item.failure_id) === selectedId)) {
            return selectedId;
          }
          return data.length > 0 ? String(data[0].failure_id) : "";
        });
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("QA cases load error:", error);
          setQaError(error.message || "Unable to load cases for QA inspection.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setQaLoading(false);
        }
      }
    }

    loadQaCases();

    return () => controller.abort();
  }, [selectedMenu, token, qaCasesRefreshKey]);

  useEffect(() => {
    if (
      selectedMenu !== "QA Inspection" ||
      !token ||
      currentUser?.role_name !== "QA/QC"
    ) {
      return;
    }

    const controller = new AbortController();
    async function loadWorkflowAssignees() {
      try {
        const response = await fetch(
          `${API_BASE_URL}/api/workflow-assignees`,
          {
            headers: { Authorization: `Bearer ${token}` },
            signal: controller.signal
          }
        );
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Failed to load workflow assignees.");
        }
        if (!Array.isArray(data)) {
          throw new Error("The workflow assignees API returned invalid data.");
        }

        setQaAssignees(data);
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("Workflow assignees load error:", error);
          setQaError(error.message || "Unable to load workflow assignees.");
        }
      }
    }

    loadWorkflowAssignees();
    return () => controller.abort();
  }, [selectedMenu, token, currentUser?.role_name]);

  useEffect(() => {
    if (
      selectedMenu !== "QA Inspection" ||
      !token ||
      !qaSelectedCaseId
    ) {
      return;
    }

    const controller = new AbortController();

    async function loadQaDetails() {
      setQaDetailsLoading(true);
      setQaError("");

      try {
        const response = await fetch(
          `${API_BASE_URL}/api/qa-inspections/cases/${qaSelectedCaseId}`,
          {
            headers: { Authorization: `Bearer ${token}` },
            signal: controller.signal
          }
        );

        let data;
        try {
          data = await response.json();
        } catch {
          throw new Error("The QA case details API returned an invalid response.");
        }

        if (!response.ok) {
          throw new Error(data.message || "Failed to load QA case details.");
        }
        if (
          !data.failureCase ||
          !Array.isArray(data.inspections) ||
          !Array.isArray(data.rdAnalyses) ||
          !Array.isArray(data.statusHistory) ||
          !Array.isArray(data.attachments)
        ) {
          throw new Error("The QA case details API returned an unexpected response.");
        }

        setQaDetails(data);
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("QA case details error:", error);
          setQaDetails(null);
          setQaError(error.message || "Unable to load QA case details.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setQaDetailsLoading(false);
        }
      }
    }

    loadQaDetails();

    return () => controller.abort();
  }, [selectedMenu, token, qaSelectedCaseId, qaDetailsRefreshKey]);

  useEffect(() => {
    if (selectedMenu !== "R&D Analysis" || !token) {
      return;
    }

    const controller = new AbortController();

    async function loadRdCases() {
      setRdLoading(true);
      setRdError("");

      try {
        const response = await fetch(
          `${API_BASE_URL}/api/rd-analyses/cases`,
          {
            headers: { Authorization: `Bearer ${token}` },
            signal: controller.signal
          }
        );

        let data;
        try {
          data = await response.json();
        } catch {
          throw new Error("The R&D cases API returned an invalid response.");
        }

        if (!response.ok) {
          throw new Error(data.message || "Failed to load cases for R&D analysis.");
        }
        if (!Array.isArray(data)) {
          throw new Error("The R&D cases API returned an unexpected response.");
        }

        setRdCases(data);
        setRdSelectedCaseId((selectedId) => {
          if (data.some((item) => String(item.failure_id) === selectedId)) {
            return selectedId;
          }
          return data.length > 0 ? String(data[0].failure_id) : "";
        });
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("R&D cases load error:", error);
          setRdError(error.message || "Unable to load cases for R&D analysis.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setRdLoading(false);
        }
      }
    }

    loadRdCases();

    return () => controller.abort();
  }, [selectedMenu, token, rdCasesRefreshKey]);

  useEffect(() => {
    if (selectedMenu !== "R&D Analysis" || !token || !rdSelectedCaseId) {
      return;
    }

    const controller = new AbortController();

    async function loadRdDetails() {
      setRdDetailsLoading(true);
      setRdError("");

      try {
        const response = await fetch(
          `${API_BASE_URL}/api/rd-analyses/cases/${rdSelectedCaseId}`,
          {
            headers: { Authorization: `Bearer ${token}` },
            signal: controller.signal
          }
        );

        let data;
        try {
          data = await response.json();
        } catch {
          throw new Error("The R&D case details API returned an invalid response.");
        }

        if (!response.ok) {
          throw new Error(data.message || "Failed to load R&D case details.");
        }
        if (
          !data.failureCase ||
          !Array.isArray(data.qaInspections) ||
          !Array.isArray(data.analyses) ||
          !Array.isArray(data.attachments)
        ) {
          throw new Error("The R&D details API returned an unexpected response.");
        }

        setRdDetails(data);
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("R&D case details error:", error);
          setRdDetails(null);
          setRdError(error.message || "Unable to load R&D case details.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setRdDetailsLoading(false);
        }
      }
    }

    loadRdDetails();

    return () => controller.abort();
  }, [selectedMenu, token, rdSelectedCaseId, rdDetailsRefreshKey]);

  useEffect(() => {
    if (selectedMenu !== "Root Cause" || !token) {
      return;
    }

    const controller = new AbortController();

    async function loadRootCases() {
      setRootLoading(true);
      setRootError("");

      try {
        const response = await fetch(
          `${API_BASE_URL}/api/root-causes/cases`,
          {
            headers: { Authorization: `Bearer ${token}` },
            signal: controller.signal
          }
        );

        let data;
        try {
          data = await response.json();
        } catch {
          throw new Error("The root-cause cases API returned an invalid response.");
        }

        if (!response.ok) {
          throw new Error(data.message || "Failed to load cases for root-cause tracking.");
        }
        if (!Array.isArray(data)) {
          throw new Error("The root-cause cases API returned an unexpected response.");
        }

        setRootCases(data);
        setRootSelectedCaseId((selectedId) => {
          if (data.some((item) => String(item.failure_id) === selectedId)) {
            return selectedId;
          }
          return data.length > 0 ? String(data[0].failure_id) : "";
        });
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("Root-cause cases load error:", error);
          setRootError(error.message || "Unable to load cases for root-cause tracking.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setRootLoading(false);
        }
      }
    }

    loadRootCases();

    return () => controller.abort();
  }, [selectedMenu, token, rootCasesRefreshKey]);

  useEffect(() => {
    if (selectedMenu !== "Root Cause" || !token || !rootSelectedCaseId) {
      return;
    }

    const controller = new AbortController();

    async function loadRootDetails() {
      setRootDetailsLoading(true);
      setRootError("");

      try {
        const response = await fetch(
          `${API_BASE_URL}/api/root-causes/cases/${rootSelectedCaseId}`,
          {
            headers: { Authorization: `Bearer ${token}` },
            signal: controller.signal
          }
        );

        let data;
        try {
          data = await response.json();
        } catch {
          throw new Error("The root-cause details API returned an invalid response.");
        }

        if (!response.ok) {
          throw new Error(data.message || "Failed to load root-cause details.");
        }
        if (!data.failureCase || !Array.isArray(data.rootCauses)) {
          throw new Error("The root-cause details API returned an unexpected response.");
        }

        setRootDetails(data);
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("Root-cause details error:", error);
          setRootDetails(null);
          setRootError(error.message || "Unable to load root-cause details.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setRootDetailsLoading(false);
        }
      }
    }

    loadRootDetails();

    return () => controller.abort();
  }, [selectedMenu, token, rootSelectedCaseId, rootDetailsRefreshKey]);

  useEffect(() => {
    if (selectedMenu !== "Status Tracking" || !token) {
      return;
    }

    const controller = new AbortController();

    async function loadStatusCases() {
      setStatusLoading(true);
      setStatusError("");

      try {
        const response = await fetch(
          `${API_BASE_URL}/api/status-tracking/cases`,
          {
            headers: { Authorization: `Bearer ${token}` },
            signal: controller.signal
          }
        );

        let data;
        try {
          data = await response.json();
        } catch {
          throw new Error("The status-tracking API returned an invalid response.");
        }

        if (!response.ok) {
          throw new Error(data.message || "Failed to load cases for status tracking.");
        }
        if (!Array.isArray(data)) {
          throw new Error("The status-tracking API returned an unexpected response.");
        }

        setStatusCases(data);
        setStatusSelectedCaseId((selectedId) => {
          if (data.some((item) => String(item.failure_id) === selectedId)) {
            return selectedId;
          }
          return data.length > 0 ? String(data[0].failure_id) : "";
        });
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("Status cases load error:", error);
          setStatusError(error.message || "Unable to load cases for status tracking.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setStatusLoading(false);
        }
      }
    }

    loadStatusCases();

    return () => controller.abort();
  }, [selectedMenu, token, statusCasesRefreshKey]);

  useEffect(() => {
    if (selectedMenu !== "Status Tracking" || !token || !statusSelectedCaseId) {
      return;
    }

    const controller = new AbortController();

    async function loadStatusDetails() {
      setStatusDetailsLoading(true);
      setStatusError("");

      try {
        const response = await fetch(
          `${API_BASE_URL}/api/status-tracking/cases/${statusSelectedCaseId}`,
          {
            headers: { Authorization: `Bearer ${token}` },
            signal: controller.signal
          }
        );

        let data;
        try {
          data = await response.json();
        } catch {
          throw new Error("The status history API returned an invalid response.");
        }

        if (!response.ok) {
          throw new Error(data.message || "Failed to load status history.");
        }
        if (!data.failureCase || !Array.isArray(data.history)) {
          throw new Error("The status history API returned an unexpected response.");
        }

        setStatusDetails(data);
        setStatusForm({
          new_status: data.failureCase.current_status || "",
          remarks: ""
        });
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("Status history load error:", error);
          setStatusDetails(null);
          setStatusError(error.message || "Unable to load status history.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setStatusDetailsLoading(false);
        }
      }
    }

    loadStatusDetails();

    return () => controller.abort();
  }, [selectedMenu, token, statusSelectedCaseId, statusDetailsRefreshKey]);

  async function handleLogin(event) {
    event.preventDefault();
    setErrorMessage("");

    if (employeeId.trim() === "" || password === "") {
      setErrorMessage("Please enter Employee ID and Password.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(`${API_BASE_URL}/api/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          employeeId: employeeId.trim(),
          password: password
        })
      });

      const data = await response.json();

      if (!response.ok) {
        setErrorMessage(data.message || "Login failed.");
        return;
      }

      setCurrentUser(data.user);
      setToken(data.token);
      setSelectedMenu("Dashboard");
      setPassword("");
    } catch (error) {
      console.error("Login error:", error);
      setErrorMessage(
        "Cannot connect to the backend. Please check the server."
      );
    } finally {
      setLoading(false);
    }
  }

  function handleLogout() {
    setCurrentUser(null);
    setToken("");
    setEmployeeId("");
    setPassword("");
    setErrorMessage("");
    setSelectedMenu("Dashboard");
    setDashboardSummary(null);
    setSummaryError("");
    setSummaryLoading(false);
    setFailureCases([]);
    setMeters([]);
    setFailureCategories([]);
    setFailureTypes([]);
    setFailureFormOpen(false);
    setFailureFormStep(1);
    setEditExistingMeter(false);
    setFailureEvidenceFiles([]);
    setAttachmentCaseId("");
    setAttachments([]);
    setAttachmentForm({
      file: null,
      attachment_category: "",
      description: ""
    });
    setAttachmentError("");
    setAttachmentNotice("");
    setReportError("");
    setReportNotice("");
    setFailureForm({
      meter_mode: "existing",
      meter_id: "",
      new_meter: {
        meter_serial_no: "",
        meter_category: "",
        meter_type: "",
        manufacturing_date: "",
        firmware_version: "",
        utility: "",
        location: "",
        installation_date: "",
        package_no: "",
        project_code: ""
      },
      failure_category_id: "",
      failure_type_id: "",
      failure_date: "",
      field_location: "",
      description: "",
      severity: "",
      smart_app_data_downloaded: "false",
      meter_condition: "",
      meter_connection_condition: ""
    });
    setQaCases([]);
    setQaSelectedCaseId("");
    setQaDetails(null);
    setQaForm({
      inspection_date: "",
      physical_condition: "",
      wiring_condition: "",
      power_supply_status: "",
      observations: "",
      qa_result: "",
      remarks: "",
      hes_bcs_finding: ""
    });
    setQaError("");
    setQaNotice("");
    setRdCases([]);
    setRdSelectedCaseId("");
    setRdDetails(null);
    setRdForm({
      analysis_date: "",
      technical_observation: "",
      log_analysis: "",
      firmware_analysis: "",
      analysis_result: "",
      recommendation: "",
      root_cause: "",
      corrective_action: "",
      preventive_action: ""
    });
    setRdError("");
    setRdNotice("");
    setRootCases([]);
    setRootSelectedCaseId("");
    setRootDetails(null);
    setRootForm({
      root_cause_category: "",
      root_cause_description: "",
      corrective_action: "",
      preventive_action: ""
    });
    setRootError("");
    setRootNotice("");
    setStatusCases([]);
    setStatusSelectedCaseId("");
    setStatusDetails(null);
    setStatusForm({ new_status: "", remarks: "" });
    setStatusError("");
    setStatusNotice("");
  }

  function updateFailureForm(field, value) {
    setFailureForm((form) => ({
      ...form,
      [field]: value,
      ...(field === "failure_category_id" ? { failure_type_id: "" } : {})
    }));
  }

  function validateFailureReportStep(step) {
    if (step === 1) {
      if (
        failureForm.meter_mode === "existing" &&
        !failureForm.meter_id
      ) {
        return "Select a registered meter to continue.";
      }
      if (
        failureForm.meter_mode === "new" &&
        !failureForm.new_meter.meter_serial_no.trim()
      ) {
        return "Enter the meter serial number to continue.";
      }
      if (
        failureForm.meter_mode === "existing" &&
        editExistingMeter &&
        !failureForm.new_meter.meter_serial_no.trim()
      ) {
        return "Meter serial number cannot be empty.";
      }
    }

    if (step === 2) {
      const missingFields = [];
      if (!failureForm.failure_category_id) {
        missingFields.push("failure category");
      }
      if (!failureForm.failure_type_id) {
        missingFields.push("failure type");
      }
      if (!failureForm.failure_date) {
        missingFields.push("failure date");
      }
      if (!failureForm.description.trim()) {
        missingFields.push("failure description");
      }
      if (missingFields.length > 0) {
        return `Please provide ${missingFields.join(", ")} before continuing.`;
      }
    }

    return "";
  }

  function validateCompleteFailureReport() {
    for (const step of [1, 2]) {
      const message = validateFailureReportStep(step);
      if (message) {
        setFailureFormStep(step);
        return message;
      }
    }
    return "";
  }

  function handleFailureFormNext() {
    const validationMessage = validateFailureReportStep(failureFormStep);
    if (validationMessage) {
      setReportError(validationMessage);
      return;
    }
    setReportError("");
    setFailureFormStep((step) => Math.min(step + 1, 3));
  }

  async function handleFailureSubmit(event) {
    event.preventDefault();
    setReportError("");
    setReportNotice("");

    if (failureFormStep < 3) {
      handleFailureFormNext();
      return;
    }

    const validationMessage = validateCompleteFailureReport();
    if (validationMessage) {
      setReportError(validationMessage);
      return;
    }

    if (!token || !currentUser?.user_id) {
      setReportError("Your login has expired. Please log in again.");
      return;
    }

    if (
      editExistingMeter &&
      !window.confirm(
        "Save these changes to the registered meter? This updates the shared meter record used by all linked failure cases."
      )
    ) {
      return;
    }

    setReportSubmitting(true);

    try {
      const response = await fetch(`${API_BASE_URL}/api/failure-cases`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          ...(failureForm.meter_mode === "new"
            ? {
                new_meter: Object.fromEntries(
                  Object.entries(failureForm.new_meter).map(([field, value]) => [
                    field,
                    value.trim() || null
                  ])
                )
              }
            : {
                meter_id: failureForm.meter_id,
                ...(editExistingMeter
                    ? {
                        meter_updates: Object.fromEntries(
                          Object.entries(failureForm.new_meter).map(
                            ([field, value]) => [field, value.trim() || null]
                          )
                        )
                    }
                    : {})
              }),
          failure_category_id: Number(failureForm.failure_category_id),
          failure_type_id: Number(failureForm.failure_type_id),
          failure_date: failureForm.failure_date,
          field_location:
            failureForm.field_location.trim() ||
            failureForm.new_meter.location.trim() ||
            null,
          description: failureForm.description.trim(),
          severity: failureForm.severity,
          smart_app_data_downloaded:
            failureForm.smart_app_data_downloaded === "true",
          meter_condition: failureForm.meter_condition.trim() || null,
          meter_connection_condition:
            failureForm.meter_connection_condition.trim() || null
        })
      });

      let data;
      try {
        data = await response.json();
      } catch {
        throw new Error("The server returned an invalid response.");
      }

      if (!response.ok) {
        const submissionError = new Error(
          data.message || "Failed to submit the failure report."
        );
        submissionError.status = response.status;
        throw submissionError;
      }

      const caseNumber = data.failure?.failure_case_no;
      const createdFailureId = data.failure?.failure_id;
      const successfulUploads = [];
      const failedUploads = [];

      for (const file of failureEvidenceFiles) {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("attachment_category", "Field evidence");

        try {
          const uploadResponse = await fetch(
            `${API_BASE_URL}/api/failure-cases/${createdFailureId}/attachments`,
            {
              method: "POST",
              headers: { Authorization: `Bearer ${token}` },
              body: formData
            }
          );
          let uploadData;
          try {
            uploadData = await uploadResponse.json();
          } catch {
            throw new Error("The attachments API returned an invalid response.");
          }
          if (!uploadResponse.ok) {
            throw new Error(uploadData.message || "Upload failed.");
          }
          successfulUploads.push(file.name);
        } catch (uploadError) {
          console.error(`Evidence upload failed for ${file.name}:`, uploadError);
          failedUploads.push(file.name);
        }
      }

      const caseMessage = caseNumber
        ? `Failure report ${caseNumber} was created successfully`
        : "Failure report was created successfully";
      const meterMessage = data.meter_created
        ? " and the new meter was registered"
        : data.meter_updated
          ? " and the registered meter details were updated"
          : "";
      const uploadMessage =
        failedUploads.length > 0
          ? `. Uploaded ${successfulUploads.length} of ${failureEvidenceFiles.length} evidence file(s). Please retry failed files from the case attachments: ${failedUploads.join(", ")}`
          : successfulUploads.length > 0
            ? ` with ${successfulUploads.length} evidence file(s) attached`
            : "";
      setReportNotice(`${caseMessage}${meterMessage}${uploadMessage}.`);
      setFailureEvidenceFiles([]);
      setAttachmentError("");
      setAttachmentNotice(
        failedUploads.length > 0
          ? `Some files could not be uploaded: ${failedUploads.join(", ")}.`
          : ""
      );
      if (failedUploads.length > 0 && createdFailureId) {
        setAttachmentCaseId(String(createdFailureId));
        setAttachmentRefreshKey((key) => key + 1);
      }
      setFailureFormOpen(false);
      setFailureFormStep(1);
      setEditExistingMeter(false);
      setFailureForm({
        meter_mode: "existing",
        meter_id: "",
        new_meter: {
          meter_serial_no: "",
          meter_category: "",
          meter_type: "",
          manufacturing_date: "",
          firmware_version: "",
          utility: "",
          location: "",
          installation_date: "",
          package_no: "",
          project_code: ""
        },
        failure_category_id: "",
        failure_type_id: "",
        failure_date: "",
        field_location: "",
        description: "",
        severity: "",
        smart_app_data_downloaded: "false",
        meter_condition: "",
        meter_connection_condition: ""
      });
      setReportsRefreshKey((key) => key + 1);
      setSummaryRefreshKey((key) => key + 1);
    } catch (error) {
      console.error("Failure report submission error:", error);
      if (error.status === 400 || error.status === 409) {
        setFailureFormStep(
          validateFailureReportStep(1) ? 1 : 2
        );
      }
      setReportError(error.message || "Unable to submit the failure report.");
    } finally {
      setReportSubmitting(false);
    }
  }

  async function handleAttachmentSubmit(event) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setAttachmentError("");
    setAttachmentNotice("");

    if (!token || !attachmentCaseId) {
      setAttachmentError("Your login has expired or no failure case is selected.");
      return;
    }

    if (!attachmentForm.file) {
      setAttachmentError("Choose a file to upload.");
      return;
    }

    if (attachmentForm.file.size > 10 * 1024 * 1024) {
      setAttachmentError("The attachment must be 10 MB or smaller.");
      return;
    }

    setAttachmentSubmitting(true);

    try {
      const formData = new FormData();
      formData.append("file", attachmentForm.file);
      formData.append(
        "attachment_category",
        attachmentForm.attachment_category.trim()
      );
      formData.append("description", attachmentForm.description.trim());

      const response = await fetch(
        `${API_BASE_URL}/api/failure-cases/${attachmentCaseId}/attachments`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: formData
        }
      );

      let data;
      try {
        data = await response.json();
      } catch {
        throw new Error("The attachments API returned an invalid response.");
      }

      if (!response.ok) {
        throw new Error(data.message || "Failed to upload the attachment.");
      }

      setAttachmentNotice(
        `${data.attachment.file_name} was uploaded successfully.`
      );
      setAttachmentForm({
        file: null,
        attachment_category: "",
        description: ""
      });
      formElement.reset();
      setAttachmentRefreshKey((key) => key + 1);
    } catch (error) {
      console.error("Failure attachment upload error:", error);
      setAttachmentError(error.message || "Unable to upload the attachment.");
    } finally {
      setAttachmentSubmitting(false);
    }
  }

  async function handleAttachmentDownload(
    attachment,
    setDownloadError = setAttachmentError
  ) {
    setDownloadError("");
    setAttachmentDownloadingId(attachment.attachment_id);

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/attachments/${attachment.attachment_id}/download`,
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );

      if (!response.ok) {
        let data;
        try {
          data = await response.json();
        } catch {
          throw new Error("The attachments API returned an invalid response.");
        }
        throw new Error(data.message || "Failed to download the attachment.");
      }

      const downloadUrl = URL.createObjectURL(await response.blob());
      const downloadLink = document.createElement("a");
      downloadLink.href = downloadUrl;
      downloadLink.download = attachment.file_name;
      document.body.appendChild(downloadLink);
      downloadLink.click();
      downloadLink.remove();
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
    } catch (error) {
      console.error("Failure attachment download error:", error);
      setDownloadError(error.message || "Unable to download the attachment.");
    } finally {
      setAttachmentDownloadingId(null);
    }
  }

  async function handleAttachmentPreview(attachment, setPreviewError) {
    setPreviewError("");
    setAttachmentDownloadingId(attachment.attachment_id);

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/attachments/${attachment.attachment_id}/download`,
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );

      if (!response.ok) {
        let data;
        try {
          data = await response.json();
        } catch {
          throw new Error("The attachments API returned an invalid response.");
        }
        throw new Error(data.message || "Failed to load the image.");
      }

      const imageBlob = await response.blob();
      if (!imageBlob.type.startsWith("image/")) {
        throw new Error("This attachment is not a supported image.");
      }

      setAttachmentPreview({
        attachmentId: attachment.attachment_id,
        fileName: attachment.file_name,
        url: URL.createObjectURL(imageBlob)
      });
    } catch (error) {
      console.error("Failure attachment preview error:", error);
      setPreviewError(error.message || "Unable to display this image.");
    } finally {
      setAttachmentDownloadingId(null);
    }
  }

  async function handleQaEvidenceSubmit(event) {
    event.preventDefault();
    setQaAttachmentError("");
    const formElement = event.currentTarget;

    if (!qaSelectedCaseId || !qaEvidenceFile) {
      setQaAttachmentError("Choose an image to upload for R&D analysis.");
      return;
    }

    const formData = new FormData();
    formData.append("file", qaEvidenceFile);
    formData.append("attachment_category", "QA finding for R&D");
    formData.append("description", qaEvidenceDescription.trim());
    setQaEvidenceSubmitting(true);

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/failure-cases/${qaSelectedCaseId}/attachments`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: formData
        }
      );

      let data;
      try {
        data = await response.json();
      } catch {
        throw new Error("The attachments API returned an invalid response.");
      }

      if (!response.ok) {
        throw new Error(data.message || "Failed to upload the QA image.");
      }

      setQaAttachmentError("");
      setQaNotice(
        `${data.attachment.file_name} was uploaded for R&D analysis.`
      );
      setQaEvidenceFile(null);
      setQaEvidenceDescription("");
      formElement.reset();
      setQaDetailsRefreshKey((key) => key + 1);
    } catch (error) {
      console.error("QA evidence upload error:", error);
      setQaAttachmentError(error.message || "Unable to upload the QA image.");
    } finally {
      setQaEvidenceSubmitting(false);
    }
  }

  function updateQaForm(field, value) {
    setQaForm((form) => ({
      ...form,
      [field]: value
    }));
  }

  async function handleQaSubmit(event) {
    event.preventDefault();
    setQaError("");
    setQaNotice("");

    if (!qaSelectedCaseId || !qaForm.inspection_date || !qaForm.qa_result.trim()) {
      setQaError("Select a case and provide the inspection date and QA result.");
      return;
    }

    if (!token) {
      setQaError("Your login has expired. Please log in again.");
      return;
    }

    setQaSubmitting(true);

    try {
      const response = await fetch(`${API_BASE_URL}/api/qa-inspections`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          failure_id: Number(qaSelectedCaseId),
          inspection_date: new Date(qaForm.inspection_date).toISOString(),
          physical_condition: qaForm.physical_condition.trim() || null,
          wiring_condition: qaForm.wiring_condition.trim() || null,
          power_supply_status: qaForm.power_supply_status.trim() || null,
          observations: qaForm.observations.trim() || null,
          qa_result: qaForm.qa_result.trim(),
          remarks: qaForm.remarks.trim() || null,
          hes_bcs_finding: qaForm.hes_bcs_finding.trim() || null
        })
      });

      let data;
      try {
        data = await response.json();
      } catch {
        throw new Error("The server returned an invalid response.");
      }

      if (!response.ok) {
        throw new Error(data.message || "Failed to save the QA inspection.");
      }

      setQaNotice(
        `QA inspection ${data.inspection.qa_inspection_id} was saved for ${qaDetails?.failureCase.failure_case_no || "the selected case"}. QA/QC users can now choose a case decision below.`
      );
      setQaForm({
        inspection_date: "",
        physical_condition: "",
        wiring_condition: "",
        power_supply_status: "",
        observations: "",
        qa_result: "",
        remarks: "",
        hes_bcs_finding: ""
      });
      setQaCasesRefreshKey((key) => key + 1);
      setQaDetailsRefreshKey((key) => key + 1);
    } catch (error) {
      console.error("QA inspection submission error:", error);
      setQaError(error.message || "Unable to save the QA inspection.");
    } finally {
      setQaSubmitting(false);
    }
  }

  async function handleQaDecisionSubmit(event) {
    event.preventDefault();
    setQaError("");
    setQaNotice("");

    if (!qaSelectedCaseId || !qaDecisionForm.action) {
      setQaError("Select a case action before continuing.");
      return;
    }
    if (!qaDecisionForm.reason.trim()) {
      setQaError("A reason is required for every QA routing decision.");
      return;
    }
    if (
      qaDecisionForm.action === "close" &&
      !qaDecisionForm.remarks.trim()
    ) {
      setQaError("Provide remarks before closing the case.");
      return;
    }
    if (
      ["return_to_field", "forward_to_rd"].includes(qaDecisionForm.action) &&
      !qaDecisionForm.target_user_id
    ) {
      setQaError("Select an active user to receive this case.");
      return;
    }

    if (
      qaDecisionForm.action === "close" &&
      !window.confirm(
        "Close this failure case? The status will become Closed and the action will be saved in history."
      )
    ) {
      return;
    }

    setQaDecisionSubmitting(true);
    try {
      const response = await fetch(
        `${API_BASE_URL}/api/qa-inspections/cases/${qaSelectedCaseId}/decision`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            ...qaDecisionForm,
            target_user_id: qaDecisionForm.target_user_id
              ? Number(qaDecisionForm.target_user_id)
              : null
          })
        }
      );
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to complete the QA decision.");
      }

      setQaNotice(
        `${data.failureCase.failure_case_no} was routed to ${data.failureCase.current_status}.`
      );
      setQaDecisionForm({
        action: "",
        reason: "",
        remarks: "",
        target_user_id: ""
      });
      setQaCasesRefreshKey((key) => key + 1);
      setQaDetailsRefreshKey((key) => key + 1);
      setReportsRefreshKey((key) => key + 1);
      setSummaryRefreshKey((key) => key + 1);
    } catch (error) {
      console.error("QA decision error:", error);
      setQaError(error.message || "Unable to complete the QA decision.");
    } finally {
      setQaDecisionSubmitting(false);
    }
  }

  async function handleFieldCaseUpdate(event) {
    event.preventDefault();
    setFieldUpdateError("");
    setFieldUpdateNotice("");
    setFieldUpdateNotice("");

    if (!fieldUpdateCaseId || !fieldUpdateForm.description.trim()) {
      setFieldUpdateError("Provide the updated field description.");
      return;
    }

    setFieldUpdateSubmitting(true);
    try {
      const response = await fetch(
        `${API_BASE_URL}/api/field-cases/${fieldUpdateCaseId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            ...fieldUpdateForm,
            field_location: fieldUpdateForm.field_location.trim() || null,
            description: fieldUpdateForm.description.trim(),
            meter_condition: fieldUpdateForm.meter_condition.trim() || null,
            meter_connection_condition:
              fieldUpdateForm.meter_connection_condition.trim() || null
          })
        }
      );
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to update the returned case.");
      }

      setFieldUpdateNotice(
        `${data.failureCase.failure_case_no} was sent back to QA for review.`
      );
      setFieldUpdateCaseId("");
      setReportsRefreshKey((key) => key + 1);
      setSummaryRefreshKey((key) => key + 1);
    } catch (error) {
      console.error("Field case update error:", error);
      setFieldUpdateError(error.message || "Unable to update the returned case.");
    } finally {
      setFieldUpdateSubmitting(false);
    }
  }

  function updateRdForm(field, value) {
    setRdForm((form) => ({
      ...form,
      [field]: value
    }));
  }

  async function handleRdSubmit(event) {
    event.preventDefault();
    setRdError("");
    setRdNotice("");

    if (
      !rdSelectedCaseId ||
      !rdForm.analysis_date ||
      !rdForm.analysis_result.trim()
    ) {
      setRdError("Select a case and provide the analysis date and result.");
      return;
    }

    if (!token) {
      setRdError("Your login has expired. Please log in again.");
      return;
    }

    setRdSubmitting(true);

    try {
      const response = await fetch(`${API_BASE_URL}/api/rd-analyses`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          failure_id: Number(rdSelectedCaseId),
          analysis_date: new Date(rdForm.analysis_date).toISOString(),
          technical_observation: rdForm.technical_observation.trim() || null,
          log_analysis: rdForm.log_analysis.trim() || null,
          firmware_analysis: rdForm.firmware_analysis.trim() || null,
          analysis_result: rdForm.analysis_result.trim(),
          recommendation: rdForm.recommendation.trim() || null,
          root_cause: rdForm.root_cause.trim() || null,
          corrective_action: rdForm.corrective_action.trim() || null,
          preventive_action: rdForm.preventive_action.trim() || null
        })
      });

      let data;
      try {
        data = await response.json();
      } catch {
        throw new Error("The server returned an invalid response.");
      }

      if (!response.ok) {
        throw new Error(data.message || "Failed to save the R&D analysis.");
      }

      setRdNotice(
        `R&D analysis ${data.analysis.rd_analysis_id} was saved for ${rdDetails?.failureCase.failure_case_no || "the selected case"}.`
      );
      setRdForm({
        analysis_date: "",
        technical_observation: "",
        log_analysis: "",
        firmware_analysis: "",
        analysis_result: "",
        recommendation: "",
        root_cause: "",
        corrective_action: "",
        preventive_action: ""
      });
      setRdCasesRefreshKey((key) => key + 1);
      setRdDetailsRefreshKey((key) => key + 1);
    } catch (error) {
      console.error("R&D analysis submission error:", error);
      setRdError(error.message || "Unable to save the R&D analysis.");
    } finally {
      setRdSubmitting(false);
    }
  }

  function updateRootForm(field, value) {
    setRootForm((form) => ({
      ...form,
      [field]: value
    }));
  }

  async function handleRootSubmit(event) {
    event.preventDefault();
    setRootError("");
    setRootNotice("");

    if (!rootSelectedCaseId || !rootForm.root_cause_description.trim()) {
      setRootError("Select a case and enter the root-cause description.");
      return;
    }

    if (!token) {
      setRootError("Your login has expired. Please log in again.");
      return;
    }

    setRootSubmitting(true);

    try {
      const response = await fetch(`${API_BASE_URL}/api/root-causes`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          failure_id: Number(rootSelectedCaseId),
          root_cause_category: rootForm.root_cause_category.trim() || null,
          root_cause_description: rootForm.root_cause_description.trim(),
          corrective_action: rootForm.corrective_action.trim() || null,
          preventive_action: rootForm.preventive_action.trim() || null
        })
      });

      let data;
      try {
        data = await response.json();
      } catch {
        throw new Error("The server returned an invalid response.");
      }

      if (!response.ok) {
        throw new Error(data.message || "Failed to save the root-cause record.");
      }

      setRootNotice(
        `Root-cause record ${data.rootCause.root_cause_id} was saved for ${rootDetails?.failureCase.failure_case_no || "the selected case"}.`
      );
      setRootForm({
        root_cause_category: "",
        root_cause_description: "",
        corrective_action: "",
        preventive_action: ""
      });
      setRootCasesRefreshKey((key) => key + 1);
      setRootDetailsRefreshKey((key) => key + 1);
    } catch (error) {
      console.error("Root-cause submission error:", error);
      setRootError(error.message || "Unable to save the root-cause record.");
    } finally {
      setRootSubmitting(false);
    }
  }

  async function handleStatusSubmit(event) {
    event.preventDefault();
    setStatusError("");
    setStatusNotice("");

    if (!statusSelectedCaseId || !statusForm.new_status) {
      setStatusError("Select a case and a new status.");
      return;
    }

    if (!token) {
      setStatusError("Your login has expired. Please log in again.");
      return;
    }

    setStatusSubmitting(true);

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/status-tracking/cases/${statusSelectedCaseId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            new_status: statusForm.new_status,
            remarks: statusForm.remarks.trim() || null
          })
        }
      );

      let data;
      try {
        data = await response.json();
      } catch {
        throw new Error("The server returned an invalid response.");
      }

      if (!response.ok) {
        throw new Error(data.message || "Failed to update the case status.");
      }

      setStatusNotice(
        `${data.failureCase.failure_case_no} changed from ${data.history.status} to ${data.history.new_status}.`
      );
      setStatusCasesRefreshKey((key) => key + 1);
      setStatusDetailsRefreshKey((key) => key + 1);
      setSummaryRefreshKey((key) => key + 1);
    } catch (error) {
      console.error("Status update error:", error);
      setStatusError(error.message || "Unable to update the case status.");
    } finally {
      setStatusSubmitting(false);
    }
  }

  if (!currentUser) {
    return (
      <div className="login-page">
        <div className="login-card">
          <div className="system-icon">SM</div>

          <h1>Smart Meter</h1>
          <h2>Field Failure Reporting and Tracking System</h2>
          <p className="welcome-text">
            Welcome! Please log in to continue.
          </p>

          <form onSubmit={handleLogin}>
            <label htmlFor="employeeId">Employee ID</label>
            <input
              id="employeeId"
              type="text"
              placeholder="Enter your Employee ID"
              value={employeeId}
              onChange={(event) => setEmployeeId(event.target.value)}
            />

            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              placeholder="Enter your password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />

            {errorMessage && (
              <p className="error-message">{errorMessage}</p>
            )}

            <div className="forgot-password">
              <button
                type="button"
                onClick={() =>
                  alert(
                    "Please contact the system administrator to reset your password."
                  )
                }
              >
                Forgot Password?
              </button>
            </div>

            <button
              className="login-button"
              type="submit"
              disabled={loading}
            >
              {loading ? "Logging in..." : "Log In"}
            </button>
          </form>

          <p className="footer-text">
            Smart Meter Field Failure Management
          </p>
        </div>
      </div>
    );
  }

  const menuItems = [
    "Dashboard",
    ...(["Admin", "Field Executive"].includes(currentUser.role_name)
      ? ["Failure Reports"]
      : []),
    ...(["Admin", "QA/QC"].includes(currentUser.role_name)
      ? ["QA Inspection"]
      : []),
    ...(["Admin", "R&D"].includes(currentUser.role_name)
      ? ["R&D Analysis"]
      : []),
    "Status Tracking",
    "Reports",
    ...(currentUser.role_name === "Admin" ? ["User Management"] : [])
  ];
  const meterNames = new Map(
    meters.map((meter) => [
      String(meter.meter_id),
      [
        meter.meter_serial_no || `Meter ${meter.meter_id}`,
        meter.meter_type,
        meter.utility,
        meter.package_no ? `Package ${meter.package_no}` : null
      ].filter(Boolean).join(" · ")
    ])
  );
  const categoryNames = new Map(
    failureCategories.map((category) => [
      String(category.failure_category_id),
      category.failure_category_name
    ])
  );
  const typeNames = new Map(
    failureTypes.map((type) => [
      String(type.failure_type_id),
      type.failure_type_name
    ])
  );
  const selectedAttachmentCase = failureCases.find(
    (failureCase) => String(failureCase.failure_id) === attachmentCaseId
  );
  const availableFailureTypes = failureTypes.filter(
    (type) =>
      String(type.failure_category_id) === failureForm.failure_category_id &&
      type.is_active !== false
  );
  const canSubmitQa = ["QA/QC", "Admin"].includes(currentUser.role_name);
  const canSubmitRd = ["R&D", "Admin"].includes(currentUser.role_name);
  const canWriteRdAnalysis =
    canSubmitRd &&
    (currentUser.role_name === "Admin" ||
      (rdDetails?.failureCase.current_status &&
        ["Assigned to R&D", "Under Investigation"].includes(
          rdDetails.failureCase.current_status
        ) &&
        Number(rdDetails.failureCase.assigned_to) ===
          Number(currentUser.user_id)));
  const canSubmitRootCause = ["R&D", "Admin", "HOD"].includes(
    currentUser.role_name
  );
  const dashboardCardSets = {
    Admin: [
      ["Total Users", "total_users"],
      ["Active Users", "active_users"],
      ["Total Failure Cases", "total_cases"],
      ["Open Cases", "open_cases"],
      ["Under Investigation", "under_investigation_cases"],
      ["Closed Cases", "closed_cases"]
    ],
    "Field Executive": [
      ["My Reported Cases", "my_reported_cases"],
      ["Open Cases", "open_cases"],
      ["Returned Cases", "returned_cases"],
      ["Closed Cases", "closed_cases"]
    ],
    "QA/QC": [
      ["Cases Awaiting QA", "cases_awaiting_qa"],
      ["Returned from R&D", "cases_returned_from_rd"],
      ["Returned to Field", "cases_returned_to_field"],
      ["Closed Cases", "closed_cases"]
    ],
    "R&D": [
      ["Cases Assigned to R&D", "cases_assigned_to_rd"],
      ["Under Investigation", "under_investigation_cases"],
      ["Cases Submitted to QA", "cases_submitted_to_qa"]
    ]
  };
  const roleDashboardCards = dashboardCardSets[currentUser.role_name];
  const selectedFieldUpdateCase = failureCases.find(
    (failureCase) =>
      String(failureCase.failure_id) === fieldUpdateCaseId
  );
  const canDecideQaCase =
    currentUser.role_name === "QA/QC" &&
    qaDetails?.inspections.length > 0 &&
    (qaDetails.failureCase.current_status === "Open" ||
      (qaDetails.failureCase.current_status === "Returned to QA" &&
        Number(qaDetails.failureCase.assigned_to) ===
          Number(currentUser.user_id)));
  const renderCaseAttachments = (caseAttachments, setSectionError) => (
    <section className="qa-evidence-section">
      <h3>Case photos and attachments</h3>
      {caseAttachments.length === 0 ? (
        <p>No evidence files are attached to this case.</p>
      ) : (
        <div className="attachments-list qa-attachments-list">
          {caseAttachments.map((attachment) => {
            const isImage = ["JPG", "PNG", "WEBP"].includes(
              String(attachment.file_type).toUpperCase()
            );
            const imageIsOpen =
              attachmentPreview?.attachmentId === attachment.attachment_id;

            return (
              <article
                className="attachment-item qa-attachment-item"
                key={attachment.attachment_id}
              >
                <div className="qa-attachment-info">
                  <strong>{attachment.file_name}</strong>
                  <p>
                    {attachment.attachment_category ||
                      attachment.file_type ||
                      "Evidence"}
                    {attachment.uploaded_by_name
                      ? ` · Uploaded by ${attachment.uploaded_by_name}`
                      : ""}
                  </p>
                  {attachment.description && <p>{attachment.description}</p>}
                </div>
                <div className="qa-attachment-actions">
                  {isImage && attachment.download_available && (
                    <button
                      className="secondary-button"
                      type="button"
                      onClick={() => {
                        if (imageIsOpen) {
                          setAttachmentPreview(null);
                          return;
                        }
                        handleAttachmentPreview(attachment, setSectionError);
                      }}
                      disabled={
                        attachmentDownloadingId === attachment.attachment_id
                      }
                    >
                      {attachmentDownloadingId === attachment.attachment_id
                        ? "Loading image..."
                        : imageIsOpen
                          ? "Hide image"
                          : "View image"}
                    </button>
                  )}
                  {attachment.download_available ? (
                    <button
                      className="secondary-button"
                      type="button"
                      onClick={() =>
                        handleAttachmentDownload(attachment, setSectionError)
                      }
                      disabled={
                        attachmentDownloadingId === attachment.attachment_id
                      }
                    >
                      {attachmentDownloadingId === attachment.attachment_id
                        ? "Working..."
                        : "Download"}
                    </button>
                  ) : (
                    <span className="attachment-unavailable">
                      File unavailable
                    </span>
                  )}
                </div>
                {imageIsOpen && (
                  <div className="qa-image-preview">
                    <img
                      src={attachmentPreview.url}
                      alt={`Evidence: ${attachmentPreview.fileName}`}
                    />
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
  const renderReportBreakdown = (title, entries, emptyMessage) => {
    const largestCount = Math.max(1, ...entries.map((entry) => entry.count));

    return (
      <section className="reports-card">
        <h3>{title}</h3>
        {entries.length === 0 ? (
          <p className="reports-empty">{emptyMessage}</p>
        ) : (
          <div className="reports-breakdown-list">
            {entries.map((entry) => (
              <div className="reports-breakdown-item" key={entry.label}>
                <div className="reports-breakdown-label">
                  <span>{entry.label}</span>
                  <strong>{entry.count}</strong>
                </div>
                <div
                  className="reports-bar-track"
                  role="progressbar"
                  aria-label={`${entry.label}: ${entry.count} cases`}
                  aria-valuemin="0"
                  aria-valuemax={largestCount}
                  aria-valuenow={entry.count}
                >
                  <div
                    className="reports-bar"
                    style={{
                      width: `${(entry.count / largestCount) * 100}%`
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    );
  };

  const renderSummaryTable = (entries) => (
    <div className="reports-summary-table-wrapper">
      {entries.length === 0 ? (
        <p className="reports-empty">No records are available.</p>
      ) : (
        <table className="reports-summary-table">
          <thead>
            <tr>
              <th>Category</th>
              <th>Cases</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((entry) => (
              <tr key={entry.label}>
                <td>{entry.label}</td>
                <td><strong>{entry.count}</strong></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );

  async function downloadReport(format) {
    if (!token) {
      return;
    }

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/reports/export?format=${format}`,
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );

      if (!response.ok) {
        let message = `Failed to download ${format.toUpperCase()} report`;
        try {
          const data = await response.json();
          message = data.message || message;
        } catch {
          // Keep the default export error message.
        }
        throw new Error(message);
      }

      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download =
        format === "pdf"
          ? "smart-meter-failure-report.pdf"
          : "smart-meter-failure-report.csv";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(objectUrl);
    } catch (error) {
      setReportsPageError(error.message || "Unable to download the report.");
    }
  }

  return (
    <div className="dashboard-layout">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="system-icon">SM</div>
          <div>
            <h2>Smart Meter</h2>
            <p>Failure Management</p>
          </div>
        </div>

        <p className="menu-heading">MAIN MENU</p>

        <nav className="sidebar-nav">
          {menuItems.map((item) => (
            <button
              key={item}
              type="button"
              className={
                selectedMenu === item ? "nav-item active" : "nav-item"
              }
              onClick={() => {
                setSelectedMenu(item);
                if (item === "Dashboard") {
                  setSummaryRefreshKey((key) => key + 1);
                }
                if (item === "Failure Reports") {
                  setFailureFormOpen(false);
                  setFailureFormStep(1);
                  setEditExistingMeter(false);
                  setFailureEvidenceFiles([]);
                  setReportNotice("");
                  setReportsRefreshKey((key) => key + 1);
                }
                if (item === "QA Inspection") {
                  setQaError("");
                  setQaNotice("");
                  setQaCasesRefreshKey((key) => key + 1);
                }
                if (item === "R&D Analysis") {
                  setRdError("");
                  setRdNotice("");
                  setRdCasesRefreshKey((key) => key + 1);
                }
                if (item === "Status Tracking") {
                  setStatusError("");
                  setStatusNotice("");
                  setStatusCasesRefreshKey((key) => key + 1);
                }
              }}
            >
              {item}
            </button>
          ))}
        </nav>

        <button
          className="logout-button"
          type="button"
          onClick={handleLogout}
        >
          Log Out
        </button>
      </aside>

      <main className="dashboard-main">
        <header className="dashboard-header">
          <div>
            <h1>{selectedMenu}</h1>
            <p>Smart Meter Field Failure Reporting and Tracking System</p>
          </div>

          <div className="user-info">
            <strong>{currentUser.name}</strong>
            <span>{currentUser.role_name || "User"}</span>
            <small>Employee ID: {currentUser.user_id}</small>
          </div>
        </header>

        {selectedMenu === "Dashboard" ? (
          <>
            <section className="welcome-banner">
              <h2>Welcome, {currentUser.name}!</h2>
              <p>
                Monitor field failure cases and track their progress
                from reporting to closure.
              </p>
            </section>

            <div className="summary-heading">
              <h2 className="section-title">Failure Overview</h2>
              <button
                className="summary-refresh"
                type="button"
                onClick={() => setSummaryRefreshKey((key) => key + 1)}
                disabled={summaryLoading}
              >
                {summaryLoading ? "Refreshing..." : "Refresh counts"}
              </button>
            </div>

            {summaryError && (
              <p className="error-message summary-error" role="alert">
                {summaryError}
              </p>
            )}

            {workflowDashboardError && (
              <p className="error-message summary-error" role="alert">
                {workflowDashboardError}
              </p>
            )}

            {currentUser.role_name === "Field Executive" && (
              <button
                className="primary-button report-new-dashboard-button"
                type="button"
                onClick={() => {
                  setSelectedMenu("Failure Reports");
                  setFailureFormOpen(true);
                  setFailureFormStep(1);
                  setEditExistingMeter(false);
                  setFailureEvidenceFiles([]);
                  setReportError("");
                  setReportNotice("");
                }}
              >
                Report New Failure
              </button>
            )}

            <section className="summary-grid">
              {(roleDashboardCards || [
                ["Total Failure Cases", "total_cases"],
                ["Open Cases", "open_cases"],
                ["Under Investigation", "under_investigation_cases"],
                ["Closed Cases", "closed_cases"]
              ]).map(([label, field]) => {
                const summary =
                  roleDashboardCards
                    ? workflowDashboard
                    : dashboardSummary;
                const isLoading =
                  roleDashboardCards
                    ? workflowDashboardLoading
                    : summaryLoading;
                const hasError =
                  roleDashboardCards
                    ? workflowDashboardError
                    : summaryError;

                return (
                  <div
                    className={`summary-card summary-card--${field}`}
                    key={field}
                  >
                    <span>{label}</span>
                    <strong>
                      {isLoading ? "..." : summary?.[field] ?? "—"}
                    </strong>
                    <p>
                      {hasError
                        ? "Summary unavailable"
                        : "Current database count"}
                    </p>
                  </div>
                );
              })}
            </section>

            {reportsSummary && (
              <section className="dashboard-report-section">
                <div className="dashboard-report-heading">
                  <div>
                    <h2>Reporting Analytics</h2>
                    <p>Graphical overview of the available report data.</p>
                  </div>
                  <button
                    className="secondary-button"
                    type="button"
                    onClick={() => setSelectedMenu("Reports")}
                  >
                    Open detailed reports
                  </button>
                </div>
                <div className="dashboard-report-grid">
                  {renderReportBreakdown(
                    "Current status",
                    reportsSummary.status_breakdown,
                    "No status counts are available."
                  )}
                  {renderReportBreakdown(
                    "Severity",
                    reportsSummary.severity_breakdown,
                    "No severity counts are available."
                  )}
                  {renderReportBreakdown(
                    "Failure category",
                    reportsSummary.category_breakdown,
                    "No failure categories have been recorded."
                  )}
                  {renderReportBreakdown(
                    "Monthly trend",
                    reportsSummary.monthly_trend.map((entry) => ({
                      label: new Date(
                        `${entry.month}-01T00:00:00`
                      ).toLocaleDateString(undefined, {
                        month: "short",
                        year: "numeric"
                      }),
                      count: entry.count
                    })),
                    "No monthly trend data is available."
                  )}
                  {renderReportBreakdown(
                    "Workflow coverage",
                    reportsSummary.workflow_coverage,
                    "No workflow records are available."
                  )}
                </div>
              </section>
            )}

            {currentUser.role_name !== "Field Executive" && (
              <section className="dashboard-panel dashboard-workflow">
                <h2>System Workflow</h2>
                <div className="workflow-list workflow-list--compact">
                  <div><span>1</span>Field Executive — Report the failure</div>
                  <div><span>2</span>QA Team — Inspect and decide</div>
                  <div><span>3</span>R&amp;D Team — Analyse and record root cause and actions</div>
                  <div><span>4</span>Closure &amp; status tracking</div>
                </div>
              </section>
            )}
          </>
        ) : selectedMenu === "Failure Reports" ? (
          <section className="failure-reports-panel">
            <div className="failure-reports-heading">
              <div>
                <h2>{failureFormOpen ? "Create Failure Report" : "Failure Cases"}</h2>
                <p>
                  Record a field failure and track its case number and status.
                </p>
              </div>
              {failureFormOpen ? (
                <button
                  className="secondary-button"
                  type="button"
                  onClick={() => {
                    setFailureFormOpen(false);
                    setFailureFormStep(1);
                    setEditExistingMeter(false);
                    setReportError("");
                  }}
                  disabled={reportSubmitting}
                >
                  Back to failure cases
                </button>
              ) : (
                ["Field Executive", "Admin"].includes(currentUser.role_name) ? (
                  <button
                    className="primary-button"
                    type="button"
                    onClick={() => {
                      setReportError("");
                      setReportNotice("");
                      setFailureFormStep(1);
                      setEditExistingMeter(false);
                      setFailureEvidenceFiles([]);
                      setFailureFormOpen(true);
                    }}
                  >
                    {currentUser.role_name === "Field Executive"
                      ? "Report New Failure"
                      : "Create New Failure Report"}
                  </button>
                ) : null
              )}
            </div>

            {reportNotice && (
              <p className="report-success" role="status">
                {reportNotice}
              </p>
            )}
            {fieldUpdateNotice && (
              <p className="report-success" role="status">
                {fieldUpdateNotice}
              </p>
            )}
            {reportError && (
              <p className="error-message report-error" role="alert">
                {reportError}
              </p>
            )}

            {failureFormOpen ? (
              <form
                className="failure-form"
                onSubmit={handleFailureSubmit}
              >
                <nav className="failure-form-steps" aria-label="Report steps">
                  {[
                    "Meter details",
                    "Failure details",
                    "Field observations & evidence"
                  ].map((label, index) => {
                    const step = index + 1;
                    return (
                      <button
                        key={label}
                        className={
                          failureFormStep === step
                            ? "failure-step active"
                            : failureFormStep > step
                              ? "failure-step complete"
                              : "failure-step"
                        }
                        type="button"
                        aria-current={
                          failureFormStep === step ? "step" : undefined
                        }
                        onClick={() => {
                          setReportError("");
                          setFailureFormStep(step);
                        }}
                        disabled={reportSubmitting || step > failureFormStep}
                      >
                        <span>{step}</span>
                        {label}
                      </button>
                    );
                  })}
                </nav>
                <div className="failure-form-grid">
                  {failureFormStep === 1 && (
                    <>
                  <fieldset className="meter-entry-mode failure-description">
                    <legend>Meter record</legend>
                    <label>
                      <input
                        type="radio"
                        name="meter-mode"
                        value="existing"
                        checked={failureForm.meter_mode === "existing"}
                        onChange={() =>
                          {
                            setEditExistingMeter(false);
                            setFailureForm((form) => ({
                              ...form,
                              meter_mode: "existing",
                              meter_id: "",
                              new_meter: createEmptyMeterDetails()
                            }));
                          }
                        }
                        disabled={reportSubmitting}
                      />
                      Select a registered meter
                    </label>
                    <label>
                      <input
                        type="radio"
                        name="meter-mode"
                        value="new"
                        checked={failureForm.meter_mode === "new"}
                        onChange={() =>
                          {
                            setEditExistingMeter(false);
                            setFailureForm((form) => ({
                              ...form,
                              meter_mode: "new",
                              meter_id: "",
                              new_meter: createEmptyMeterDetails()
                            }));
                          }
                        }
                        disabled={reportSubmitting}
                      />
                      Enter new meter details
                    </label>
                    <p className="attachment-help">
                      Each submission creates a separate failure case. Register
                      meter details only when its serial number is not already
                      in the database.
                    </p>
                  </fieldset>

                  {failureForm.meter_mode === "existing" && (
                    <label className="failure-description">
                      Registered meter
                      <select
                        value={failureForm.meter_id}
                        onChange={(event) => {
                          const selectedMeter = meters.find(
                            (meter) =>
                              String(meter.meter_id) === event.target.value
                          );
                          setFailureForm((form) => ({
                            ...form,
                            meter_id: event.target.value,
                              field_location: selectedMeter?.location || "",
                              new_meter: selectedMeter
                              ? {
                                  meter_serial_no:
                                    selectedMeter.meter_serial_no || "",
                                  meter_category:
                                    selectedMeter.meter_category || "",
                                  meter_type: selectedMeter.meter_type || "",
                                  manufacturing_date:
                                    selectedMeter.manufacturing_date
                                      ?.toString()
                                      .slice(0, 10) || "",
                                  firmware_version:
                                    selectedMeter.firmware_version || "",
                                  utility: selectedMeter.utility || "",
                                  location: selectedMeter.location || "",
                                  installation_date:
                                    selectedMeter.installation_date
                                      ?.toString()
                                      .slice(0, 10) || "",
                                  package_no: selectedMeter.package_no || "",
                                  project_code: selectedMeter.project_code || ""
                                }
                              : form.new_meter
                          }));
                          setEditExistingMeter(false);
                        }}
                        disabled={reportSubmitting || reportsLoading}
                      >
                        <option value="">Select a meter</option>
                        {meters.map((meter) => (
                          <option key={meter.meter_id} value={meter.meter_id}>
                            {meterNames.get(String(meter.meter_id))}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  {failureForm.meter_mode === "existing" &&
                    failureForm.meter_id && (
                      <label className="meter-edit-toggle failure-description">
                        <input
                          type="checkbox"
                          checked={editExistingMeter}
                          onChange={(event) =>
                            setEditExistingMeter(event.target.checked)
                          }
                          disabled={reportSubmitting}
                        />
                        Edit and save these details to the registered meter
                        record
                      </label>
                    )}
                  {(failureForm.meter_mode === "new" ||
                    failureForm.meter_id) && (
                    <>
                      {failureForm.meter_mode === "existing" && (
                        <p className="attachment-help failure-description">
                          Meter details are loaded from the database. They are
                          read-only unless you choose to edit and save them.
                          Changes update this meter record for all linked cases.
                        </p>
                      )}
                      {meterDetailFields.map(([field, label, type, maxLength]) => (
                        <label key={field}>
                          {label}
                          <input
                            type={type}
                            maxLength={maxLength}
                            value={failureForm.new_meter[field]}
                            onChange={(event) =>
                              setFailureForm((form) => ({
                                ...form,
                                new_meter: {
                                  ...form.new_meter,
                                  [field]: event.target.value
                                }
                              }))
                            }
                            disabled={
                              reportSubmitting ||
                              (failureForm.meter_mode === "existing" &&
                                !editExistingMeter)
                            }
                          />
                        </label>
                      ))}
                    </>
                  )}
                    </>
                  )}

                  {failureFormStep === 2 && (
                    <>
                  <label>
                    Failure category
                    <select
                      value={failureForm.failure_category_id}
                      onChange={(event) =>
                        updateFailureForm(
                          "failure_category_id",
                          event.target.value
                        )
                      }
                      disabled={reportSubmitting || reportsLoading}
                    >
                      <option value="">Select a category</option>
                      {failureCategories.map((category) => (
                        <option
                          key={category.failure_category_id}
                          value={category.failure_category_id}
                        >
                          {category.failure_category_name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label>
                    Failure type
                    <select
                      value={failureForm.failure_type_id}
                      onChange={(event) =>
                        updateFailureForm("failure_type_id", event.target.value)
                      }
                      disabled={
                        reportSubmitting ||
                        reportsLoading ||
                        !failureForm.failure_category_id
                      }
                    >
                      <option value="">Select a failure type</option>
                      {availableFailureTypes.map((type) => (
                        <option
                          key={type.failure_type_id}
                          value={type.failure_type_id}
                        >
                          {type.failure_type_name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label>
                    Failure date
                    <input
                      type="date"
                      value={failureForm.failure_date}
                      onChange={(event) =>
                        updateFailureForm("failure_date", event.target.value)
                      }
                      disabled={reportSubmitting}
                    />
                  </label>

                  <label className="failure-description">
                    Failure description
                    <textarea
                      value={failureForm.description}
                      onChange={(event) =>
                        updateFailureForm("description", event.target.value)
                      }
                      rows="4"
                      disabled={reportSubmitting}
                    />
                  </label>
                    </>
                  )}

                  {failureFormStep === 3 && (
                    <>
                  <p className="attachment-help failure-description">
                    Add evidence for this case now. Supported files are
                    JPEG, PNG, WebP, or PDF up to 10 MB each.
                  </p>
                  <label className="failure-description evidence-file-picker">
                    Attach photos, logs, or documents
                    <input
                      type="file"
                      multiple
                      accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
                      disabled={reportSubmitting}
                      onChange={(event) => {
                        const selectedFiles = Array.from(
                          event.target.files || []
                        );
                        const allowedExtensions =
                          /\.(jpe?g|png|webp|pdf)$/i;
                        const invalidFile = selectedFiles.find(
                          (file) =>
                            !allowedExtensions.test(file.name) ||
                            file.size > 10 * 1024 * 1024
                        );
                        if (invalidFile) {
                          setReportError(
                            `${invalidFile.name} is not supported or exceeds 10 MB. Choose JPEG, PNG, WebP, or PDF files up to 10 MB each.`
                          );
                          event.target.value = "";
                          return;
                        }
                        setReportError("");
                        setFailureEvidenceFiles(selectedFiles);
                      }}
                    />
                  </label>
                  {failureEvidenceFiles.length > 0 && (
                    <div
                      className="evidence-file-list failure-description"
                      aria-live="polite"
                    >
                      <strong>
                        {failureEvidenceFiles.length} file(s) selected
                      </strong>
                      {failureEvidenceFiles.map((file) => (
                        <span key={`${file.name}-${file.lastModified}`}>
                          {file.name} (
                          {(file.size / (1024 * 1024)).toFixed(2)} MB)
                        </span>
                      ))}
                      <button
                        className="qa-select-button"
                        type="button"
                        onClick={() => setFailureEvidenceFiles([])}
                        disabled={reportSubmitting}
                      >
                        Remove selected files
                      </button>
                    </div>
                  )}

                  <label>
                    Severity
                    <select
                      value={failureForm.severity}
                      onChange={(event) =>
                        updateFailureForm("severity", event.target.value)
                      }
                      required
                      disabled={reportSubmitting}
                    >
                      <option value="">Select severity</option>
                      {["Critical", "High", "Medium", "Low"].map((severity) => (
                        <option key={severity} value={severity}>
                          {severity}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label>
                    Smart-app data downloaded?
                    <select
                      value={failureForm.smart_app_data_downloaded}
                      onChange={(event) =>
                        updateFailureForm(
                          "smart_app_data_downloaded",
                          event.target.value
                        )
                      }
                      disabled={reportSubmitting}
                    >
                      <option value="false">No</option>
                      <option value="true">Yes</option>
                    </select>
                  </label>

                  <label>
                    Meter condition
                    <input
                      type="text"
                      value={failureForm.meter_condition}
                      onChange={(event) =>
                        updateFailureForm("meter_condition", event.target.value)
                      }
                      placeholder="Describe the meter's physical condition"
                      disabled={reportSubmitting}
                    />
                  </label>

                  <label>
                    Meter connection condition
                    <input
                      type="text"
                      value={failureForm.meter_connection_condition}
                      onChange={(event) =>
                        updateFailureForm(
                          "meter_connection_condition",
                          event.target.value
                        )
                      }
                      placeholder="Describe the meter connection"
                      disabled={reportSubmitting}
                    />
                  </label>

                    </>
                  )}
                </div>

                <div className="failure-form-actions">
                  {failureFormStep > 1 && (
                    <button
                      className="secondary-button"
                      type="button"
                      onClick={() => {
                        setReportError("");
                        setFailureFormStep((step) => step - 1);
                      }}
                      disabled={reportSubmitting}
                    >
                      Back
                    </button>
                  )}
                  {failureFormStep < 3 ? (
                    <button
                      className="primary-button"
                      type="button"
                      onClick={handleFailureFormNext}
                      disabled={reportSubmitting || reportsLoading}
                    >
                      Next:{" "}
                      {failureFormStep === 1
                        ? "Failure details"
                        : "Field observations"}
                    </button>
                  ) : (
                    <button
                      className="primary-button"
                      type="submit"
                      disabled={reportSubmitting || reportsLoading}
                    >
                      {reportSubmitting
                        ? "Submitting report and evidence..."
                        : "Submit Failure Report"}
                    </button>
                  )}
                </div>
              </form>
            ) : (
              <>
                <div className="failure-cases-toolbar">
                  <p>
                    Showing up to 100 most recent failure cases.
                  </p>
                  <button
                    className="secondary-button"
                    type="button"
                    onClick={() => setReportsRefreshKey((key) => key + 1)}
                    disabled={reportsLoading}
                  >
                    {reportsLoading ? "Refreshing..." : "Refresh list"}
                  </button>
                </div>

                <div className="failure-table-wrapper">
                  <table className="failure-cases-table">
                    <thead>
                      <tr>
                        <th>Case number</th>
                        <th>Meter</th>
                        <th>Category</th>
                        <th>Failure type</th>
                        <th>Failure date</th>
                        <th>Severity</th>
                        <th>Status</th>
                        <th>Reported date</th>
                        <th>Actions / attachments</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reportsLoading ? (
                        <tr>
                          <td colSpan="9" className="table-empty">
                            Loading failure cases...
                          </td>
                        </tr>
                      ) : failureCases.length === 0 ? (
                        <tr>
                          <td colSpan="9" className="table-empty">
                            No failure cases found.
                          </td>
                        </tr>
                      ) : (
                        failureCases.map((failureCase) => (
                          <tr key={failureCase.failure_id}>
                            <td>{failureCase.failure_case_no || "—"}</td>
                            <td>
                              {meterNames.get(String(failureCase.meter_id)) ||
                                `Meter ${failureCase.meter_id}`}
                            </td>
                            <td>
                              {categoryNames.get(
                                String(failureCase.failure_category_id)
                              ) || "—"}
                            </td>
                            <td>
                              {typeNames.get(
                                String(failureCase.failure_type_id)
                              ) || "—"}
                            </td>
                            <td>{formatDisplayDate(failureCase.failure_date)}</td>
                            <td>{failureCase.severity || "—"}</td>
                            <td>{failureCase.current_status || "—"}</td>
                            <td>{formatDisplayDate(failureCase.reported_date)}</td>
                            <td>
                              <button
                                className="qa-select-button"
                                type="button"
                                disabled={qaEvidenceSubmitting}
                                onClick={() => {
                                  const caseId = String(failureCase.failure_id);
                                  setAttachmentCaseId((currentId) =>
                                    currentId === caseId ? "" : caseId
                                  );
                                  setAttachmentError("");
                                  setAttachmentNotice("");
                                }}
                              >
                                {attachmentCaseId ===
                                String(failureCase.failure_id)
                                  ? "Close"
                                  : "View / add"}
                              </button>
                              {currentUser.role_name === "Field Executive" &&
                                failureCase.current_status ===
                                  "Returned to Field" && (
                                  <button
                                    className="qa-select-button"
                                    type="button"
                                    onClick={() => {
                                      setFieldUpdateCaseId(
                                        String(failureCase.failure_id)
                                      );
                                      setFieldUpdateForm({
                                        field_location:
                                          failureCase.field_location || "",
                                        description:
                                          failureCase.description || "",
                                        smart_app_data_downloaded:
                                          Boolean(
                                            failureCase.smart_app_data_downloaded
                                          ),
                                        meter_condition:
                                          failureCase.meter_condition || "",
                                        meter_connection_condition:
                                          failureCase.meter_connection_condition ||
                                          ""
                                      });
                                      setFieldUpdateError("");
                                      setFieldUpdateNotice("");
                                    }}
                                  >
                                    Add requested details
                                  </button>
                                )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                {currentUser.role_name === "Field Executive" &&
                  fieldUpdateCaseId &&
                  selectedFieldUpdateCase && (
                    <form
                      className="failure-form field-return-form"
                      onSubmit={handleFieldCaseUpdate}
                    >
                      <div className="attachments-heading">
                        <div>
                          <h3>
                            Update returned case{" "}
                            {selectedFieldUpdateCase.failure_case_no}
                          </h3>
                          <p>
                            Only field-report information is editable. QA and
                            R&amp;D findings remain unchanged.
                          </p>
                        </div>
                        <button
                          className="secondary-button"
                          type="button"
                          onClick={() => setFieldUpdateCaseId("")}
                          disabled={fieldUpdateSubmitting}
                        >
                          Cancel
                        </button>
                      </div>
                      {fieldUpdateError && (
                        <p className="error-message report-error" role="alert">
                          {fieldUpdateError}
                        </p>
                      )}
                      {fieldUpdateNotice && (
                        <p className="report-success" role="status">
                          {fieldUpdateNotice}
                        </p>
                      )}
                      <div className="failure-form-grid">
                        <label>
                          Field location
                          <input
                            value={fieldUpdateForm.field_location}
                            onChange={(event) =>
                              setFieldUpdateForm((form) => ({
                                ...form,
                                field_location: event.target.value
                              }))
                            }
                            disabled={fieldUpdateSubmitting}
                          />
                        </label>
                        <label>
                          Smart-app data downloaded?
                          <select
                            value={String(
                              fieldUpdateForm.smart_app_data_downloaded
                            )}
                            onChange={(event) =>
                              setFieldUpdateForm((form) => ({
                                ...form,
                                smart_app_data_downloaded:
                                  event.target.value === "true"
                              }))
                            }
                            disabled={fieldUpdateSubmitting}
                          >
                            <option value="false">No</option>
                            <option value="true">Yes</option>
                          </select>
                        </label>
                        <label>
                          Meter condition
                          <input
                            value={fieldUpdateForm.meter_condition}
                            onChange={(event) =>
                              setFieldUpdateForm((form) => ({
                                ...form,
                                meter_condition: event.target.value
                              }))
                            }
                            disabled={fieldUpdateSubmitting}
                          />
                        </label>
                        <label>
                          Meter connection condition
                          <input
                            value={fieldUpdateForm.meter_connection_condition}
                            onChange={(event) =>
                              setFieldUpdateForm((form) => ({
                                ...form,
                                meter_connection_condition: event.target.value
                              }))
                            }
                            disabled={fieldUpdateSubmitting}
                          />
                        </label>
                        <label className="failure-description">
                          Updated failure description
                          <textarea
                            rows="4"
                            required
                            value={fieldUpdateForm.description}
                            onChange={(event) =>
                              setFieldUpdateForm((form) => ({
                                ...form,
                                description: event.target.value
                              }))
                            }
                            disabled={fieldUpdateSubmitting}
                          />
                        </label>
                      </div>
                      <div className="failure-form-actions">
                        <button
                          className="primary-button"
                          type="submit"
                          disabled={fieldUpdateSubmitting}
                        >
                          {fieldUpdateSubmitting
                            ? "Sending to QA..."
                            : "Send updated information to QA"}
                        </button>
                      </div>
                    </form>
                  )}

                {attachmentCaseId && (
                  <section className="attachments-panel">
                    <div className="attachments-heading">
                      <div>
                        <h3>
                          Attachments for{" "}
                          {selectedAttachmentCase?.failure_case_no ||
                            `Case ${attachmentCaseId}`}
                        </h3>
                        <p>
                          Upload JPEG, PNG, WebP or PDF evidence (up to 10 MB).
                        </p>
                      </div>
                      <button
                        className="secondary-button"
                        type="button"
                        onClick={() => setAttachmentCaseId("")}
                        disabled={attachmentSubmitting}
                      >
                        Close
                      </button>
                    </div>

                    {attachmentNotice && (
                      <p className="report-success" role="status">
                        {attachmentNotice}
                      </p>
                    )}
                    {attachmentError && (
                      <p className="error-message report-error" role="alert">
                        {attachmentError}
                      </p>
                    )}

                    <form
                      className="attachment-form"
                      onSubmit={handleAttachmentSubmit}
                    >
                      <label>
                        Attachment file
                        <input
                          type="file"
                          accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
                          required
                          disabled={attachmentSubmitting}
                          onChange={(event) =>
                            setAttachmentForm((form) => ({
                              ...form,
                              file: event.target.files?.[0] || null
                            }))
                          }
                        />
                      </label>
                      <label>
                        Category (optional)
                        <input
                          type="text"
                          value={attachmentForm.attachment_category}
                          maxLength="50"
                          placeholder="For example: Field photo"
                          disabled={attachmentSubmitting}
                          onChange={(event) =>
                            setAttachmentForm((form) => ({
                              ...form,
                              attachment_category: event.target.value
                            }))
                          }
                        />
                      </label>
                      <label className="attachment-description">
                        Description (optional)
                        <textarea
                          rows="2"
                          value={attachmentForm.description}
                          maxLength="2000"
                          disabled={attachmentSubmitting}
                          onChange={(event) =>
                            setAttachmentForm((form) => ({
                              ...form,
                              description: event.target.value
                            }))
                          }
                        />
                      </label>
                      <div className="attachment-form-actions">
                        <button
                          className="primary-button"
                          type="submit"
                          disabled={attachmentSubmitting || attachmentsLoading}
                        >
                          {attachmentSubmitting
                            ? "Uploading..."
                            : "Upload attachment"}
                        </button>
                      </div>
                    </form>

                    <div className="attachments-list">
                      <h4>Saved attachments</h4>
                      {attachmentsLoading ? (
                        <p className="attachment-empty">Loading attachments...</p>
                      ) : attachments.length === 0 ? (
                        <p className="attachment-empty">
                          No attachments have been recorded for this case.
                        </p>
                      ) : (
                        attachments.map((attachment) => (
                          <article
                            className="attachment-item"
                            key={attachment.attachment_id}
                          >
                            <div>
                              <strong>{attachment.file_name}</strong>
                              <p>
                                {attachment.attachment_category || "Attachment"}
                                {" · "}
                                {attachment.file_type || "File"}
                                {" · "}
                                {attachment.uploaded_by_name || "Unknown user"}
                                {" · "}
                                {formatDisplayDate(attachment.uploaded_at)}
                              </p>
                              {attachment.description && (
                                <p>{attachment.description}</p>
                              )}
                              {attachment.download_available === false && (
                                <p className="attachment-unavailable">
                                  The file is not present in the current storage folder.
                                </p>
                              )}
                            </div>
                            <button
                              className="secondary-button"
                              type="button"
                              onClick={() =>
                                handleAttachmentDownload(attachment)
                              }
                              disabled={
                                attachmentDownloadingId ===
                                  attachment.attachment_id ||
                                attachment.download_available === false
                              }
                            >
                              {attachmentDownloadingId ===
                              attachment.attachment_id
                                ? "Downloading..."
                                : attachment.download_available === false
                                  ? "Unavailable"
                                  : "Download"}
                            </button>
                          </article>
                        ))
                      )}
                    </div>
                  </section>
                )}
              </>
            )}
          </section>
        ) : selectedMenu === "QA Inspection" ? (
          <section className="qa-module">
            <div className="qa-module-heading">
              <div>
                <h2>Cases for QA Inspection</h2>
                <p>
                  Select a failure case to review its details and inspection history.
                </p>
              </div>
              <button
                className="secondary-button"
                type="button"
                onClick={() => setQaCasesRefreshKey((key) => key + 1)}
                disabled={qaLoading}
              >
                {qaLoading ? "Refreshing..." : "Refresh cases"}
              </button>
            </div>

            {qaNotice && (
              <p className="report-success" role="status">
                {qaNotice}
              </p>
            )}
            {qaError && (
              <p className="error-message report-error" role="alert">
                {qaError}
              </p>
            )}

            <div className="failure-table-wrapper">
              <table className="failure-cases-table qa-cases-table">
                <thead>
                  <tr>
                    <th>Case number</th>
                    <th>Meter</th>
                    <th>Failure type</th>
                    <th>Failure date</th>
                    <th>Current status</th>
                    <th>Latest QA result</th>
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {qaLoading ? (
                    <tr>
                      <td colSpan="7" className="table-empty">
                        Loading cases...
                      </td>
                    </tr>
                  ) : qaCases.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="table-empty">
                        No failure cases are available for inspection.
                      </td>
                    </tr>
                  ) : (
                    qaCases.map((item) => (
                      <tr
                        key={item.failure_id}
                        className={
                          String(item.failure_id) === qaSelectedCaseId
                            ? "qa-case-selected"
                            : ""
                        }
                      >
                        <td>{item.failure_case_no}</td>
                        <td>
                          {item.meter_serial_no || `Meter ${item.meter_id}`}
                        </td>
                        <td>{item.failure_type_name || "—"}</td>
                        <td>{formatDisplayDate(item.failure_date)}</td>
                        <td>{item.current_status || "—"}</td>
                        <td>{item.latest_qa_result || "Not inspected yet"}</td>
                        <td>
                          <button
                            className="qa-select-button"
                            type="button"
                            disabled={qaEvidenceSubmitting}
                            onClick={() => {
                              setQaSelectedCaseId(String(item.failure_id));
                              setQaDetails(null);
                              setQaNotice("");
                              setQaError("");
                              setQaAttachmentError("");
                              setQaDecisionForm({
                                action: "",
                                reason: "",
                                remarks: "",
                                target_user_id: ""
                              });
                              setQaEvidenceFile(null);
                              setQaEvidenceDescription("");
                              setAttachmentPreview(null);
                              setQaForm({
                                inspection_date: "",
                                physical_condition: "",
                                wiring_condition: "",
                                power_supply_status: "",
                                observations: "",
                                qa_result: "",
                                remarks: "",
                                hes_bcs_finding: ""
                              });
                            }}
                          >
                            {String(item.failure_id) === qaSelectedCaseId
                              ? "Selected"
                              : "Inspect"}
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {qaSelectedCaseId && (
              <div className="qa-details-grid">
                <section className="dashboard-panel qa-case-details">
                  <h2>Selected Case Details</h2>
                  {qaDetailsLoading ? (
                    <p>Loading case details...</p>
                  ) : qaDetails ? (
                    <>
                      <dl className="qa-detail-list">
                        <div>
                          <dt>Case number</dt>
                          <dd>{qaDetails.failureCase.failure_case_no}</dd>
                        </div>
                        <div>
                          <dt>Meter</dt>
                          <dd>
                            {qaDetails.failureCase.meter_serial_no ||
                              `Meter ${qaDetails.failureCase.meter_id}`}
                          </dd>
                        </div>
                        <div>
                          <dt>Meter type / category / firmware</dt>
                          <dd>
                            {qaDetails.failureCase.meter_type || "—"} /{" "}
                            {qaDetails.failureCase.meter_category || "—"} /{" "}
                            {qaDetails.failureCase.firmware_version || "—"}
                          </dd>
                        </div>
                        <div>
                          <dt>Manufactured / installed</dt>
                          <dd>
                            {formatDisplayDate(
                              qaDetails.failureCase.manufacturing_date
                            )}{" "}
                            /{" "}
                            {formatDisplayDate(
                              qaDetails.failureCase.installation_date
                            )}
                          </dd>
                        </div>
                        <div>
                          <dt>Utility / project / package</dt>
                          <dd>
                            {qaDetails.failureCase.utility || "—"} /{" "}
                            {qaDetails.failureCase.project_code || "—"} /{" "}
                            {qaDetails.failureCase.package_no || "—"}
                          </dd>
                        </div>
                        <div>
                          <dt>Category / failure type</dt>
                          <dd>
                            {qaDetails.failureCase.failure_category_name || "—"}{" "}
                            / {qaDetails.failureCase.failure_type_name || "—"}
                          </dd>
                        </div>
                        <div>
                          <dt>Severity / status</dt>
                          <dd>
                            {qaDetails.failureCase.severity || "—"} /{" "}
                            {qaDetails.failureCase.current_status || "—"}
                          </dd>
                        </div>
                        <div>
                          <dt>Field location</dt>
                          <dd>{qaDetails.failureCase.field_location || "—"}</dd>
                        </div>
                        <div>
                          <dt>Reported by / assigned to</dt>
                          <dd>
                            {qaDetails.failureCase.reported_by_name || "—"} /{" "}
                            {qaDetails.failureCase.assigned_to_name || "—"}
                          </dd>
                        </div>
                        <div>
                          <dt>Failure date / reported date</dt>
                          <dd>
                            {formatDisplayDate(qaDetails.failureCase.failure_date)} /{" "}
                            {formatDisplayDate(qaDetails.failureCase.reported_date)}
                          </dd>
                        </div>
                        <div>
                          <dt>Smart-app data downloaded</dt>
                          <dd>
                            {qaDetails.failureCase.smart_app_data_downloaded == null
                              ? "—"
                              : qaDetails.failureCase.smart_app_data_downloaded
                                ? "Yes"
                                : "No"}
                          </dd>
                        </div>
                      </dl>
                      <h3>Failure description</h3>
                      <p>{qaDetails.failureCase.description || "No description provided."}</p>
                      <h3>Reported meter condition</h3>
                      <p>
                        {qaDetails.failureCase.meter_condition || "—"}
                      </p>
                      <h3>Reported connection condition</h3>
                      <p>
                        {qaDetails.failureCase.meter_connection_condition || "—"}
                      </p>
                      {renderCaseAttachments(
                        qaDetails.attachments,
                        setQaAttachmentError
                      )}
                      {qaAttachmentError && (
                        <p className="error-message" role="alert">
                          {qaAttachmentError}
                        </p>
                      )}
                      {canSubmitQa && (
                        <form
                          className="qa-evidence-upload"
                          key={qaSelectedCaseId}
                          onSubmit={handleQaEvidenceSubmit}
                        >
                          <h3>Optional: Upload QA finding photo for R&amp;D</h3>
                          <p>
                            Add an image from your inspection. It will be saved
                            with this case and shown to the assigned R&amp;D
                            user.
                          </p>
                          <label>
                            Image (JPEG, PNG or WebP; up to 10 MB)
                            <input
                              type="file"
                              accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                              required
                              disabled={qaEvidenceSubmitting}
                              onChange={(event) =>
                                setQaEvidenceFile(
                                  event.target.files?.[0] || null
                                )
                              }
                            />
                          </label>
                          <label>
                            Description (optional)
                            <textarea
                              rows="2"
                              maxLength="2000"
                              value={qaEvidenceDescription}
                              disabled={qaEvidenceSubmitting}
                              onChange={(event) =>
                                setQaEvidenceDescription(event.target.value)
                              }
                            />
                          </label>
                          <div className="failure-form-actions">
                            <button
                              className="primary-button"
                              type="submit"
                              disabled={
                                qaEvidenceSubmitting ||
                                qaDetailsLoading ||
                                !qaDetails
                              }
                            >
                              {qaEvidenceSubmitting
                                ? "Uploading image..."
                                : "Upload QA image for R&D"}
                            </button>
                          </div>
                        </form>
                      )}
                    </>
                  ) : (
                    <p>Select a case to see its details.</p>
                  )}
                </section>

                <section className="dashboard-panel qa-history">
                  <h2>Previous QA Inspections</h2>
                  {qaDetailsLoading ? (
                    <p>Loading inspection history...</p>
                  ) : qaDetails?.inspections.length ? (
                    <div className="qa-history-list">
                      {qaDetails.inspections.map((inspection) => (
                        <article
                          className="qa-history-entry"
                          key={inspection.qa_inspection_id}
                        >
                          <div className="qa-history-heading">
                            <strong>
                              {inspection.qa_result || "QA result not recorded"}
                            </strong>
                            <span>
                              {formatDisplayDate(inspection.inspection_date)}
                            </span>
                          </div>
                          <p>
                            Inspected by: {inspection.inspected_by_name || "User"}
                          </p>
                          {inspection.physical_condition && (
                            <p>Physical condition: {inspection.physical_condition}</p>
                          )}
                          {inspection.wiring_condition && (
                            <p>Wiring: {inspection.wiring_condition}</p>
                          )}
                          {inspection.power_supply_status && (
                            <p>Power supply: {inspection.power_supply_status}</p>
                          )}
                          {inspection.observations && (
                            <p>Observations: {inspection.observations}</p>
                          )}
                          {inspection.hes_bcs_finding && (
                            <p>HES/BCS finding: {inspection.hes_bcs_finding}</p>
                          )}
                          {inspection.remarks && <p>Remarks: {inspection.remarks}</p>}
                        </article>
                      ))}
                    </div>
                  ) : (
                    <p>No previous QA inspections for this case.</p>
                  )}
                </section>

                <section className="dashboard-panel qa-history">
                  <h2>R&amp;D Findings for Review</h2>
                  {qaDetailsLoading ? (
                    <p>Loading R&amp;D findings...</p>
                  ) : qaDetails?.rdAnalyses.length ? (
                    <div className="qa-history-list">
                      {qaDetails.rdAnalyses.map((analysis) => (
                        <article
                          className="qa-history-entry"
                          key={analysis.rd_analysis_id}
                        >
                          <div className="qa-history-heading">
                            <strong>
                              {analysis.analysis_result ||
                                "Analysis result not recorded"}
                            </strong>
                            <span>
                              {formatDisplayDate(analysis.analysis_date)}
                            </span>
                          </div>
                          <p>
                            Analysed by: {analysis.analysed_by_name || "User"}
                          </p>
                          <p>
                            Technical observation:{" "}
                            {analysis.technical_observation || "Not recorded"}
                          </p>
                          <p>
                            Log analysis: {analysis.log_analysis || "Not recorded"}
                          </p>
                          <p>
                            Firmware analysis:{" "}
                            {analysis.firmware_analysis || "Not recorded"}
                          </p>
                          <p>
                            Root cause: {analysis.root_cause || "Not recorded"}
                          </p>
                          <p>
                            Recommendation:{" "}
                            {analysis.recommendation || "Not recorded"}
                          </p>
                          <p>
                            Corrective action:{" "}
                            {analysis.corrective_action || "Not recorded"}
                          </p>
                          <p>
                            Preventive action:{" "}
                            {analysis.preventive_action || "Not recorded"}
                          </p>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <p>No R&amp;D findings are recorded for this case.</p>
                  )}
                </section>

                <section className="dashboard-panel qa-history">
                  <h2>Case Status History</h2>
                  {qaDetailsLoading ? (
                    <p>Loading case status history...</p>
                  ) : qaDetails?.statusHistory.length ? (
                    <div className="qa-history-list">
                      {qaDetails.statusHistory.map((history) => (
                        <article
                          className="qa-history-entry"
                          key={history.status_history_id}
                        >
                          <div className="qa-history-heading">
                            <strong>
                              {history.status || "Status not recorded"}{" "}
                              {"\u2192"}{" "}
                              {history.new_status || history.status || "Status"}
                            </strong>
                            <span>{formatDisplayDate(history.changed_at)}</span>
                          </div>
                          <p>
                            Changed by: {history.changed_by_name || "User"}
                          </p>
                          <p>{history.remarks || "No decision remarks recorded."}</p>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <p>No status history is available for this case.</p>
                  )}
                </section>

                {canSubmitQa ? (
                  <form className="failure-form qa-inspection-form" onSubmit={handleQaSubmit}>
                    <h2>Step 1: Record QA Inspection Findings</h2>
                    <p className="qa-form-help">
                      Save your findings first. After saving, QA/QC users can
                      choose whether to close the case, return it to Field, or
                      forward it to R&amp;D in Step 2 below.
                    </p>
                    <div className="failure-form-grid">
                      <label>
                        Inspection date and time
                        <input
                          type="datetime-local"
                          value={qaForm.inspection_date}
                          onChange={(event) =>
                            updateQaForm("inspection_date", event.target.value)
                          }
                          required
                          disabled={qaSubmitting}
                        />
                      </label>
                      <label>
                        Physical condition
                        <input
                          value={qaForm.physical_condition}
                          onChange={(event) =>
                            updateQaForm("physical_condition", event.target.value)
                          }
                          disabled={qaSubmitting}
                        />
                      </label>
                      <label>
                        Wiring condition
                        <input
                          value={qaForm.wiring_condition}
                          onChange={(event) =>
                            updateQaForm("wiring_condition", event.target.value)
                          }
                          disabled={qaSubmitting}
                        />
                      </label>
                      <label>
                        Power supply status
                        <input
                          value={qaForm.power_supply_status}
                          onChange={(event) =>
                            updateQaForm("power_supply_status", event.target.value)
                          }
                          disabled={qaSubmitting}
                        />
                      </label>
                      <label>
                        HES/BCS finding
                        <textarea
                          rows="3"
                          value={qaForm.hes_bcs_finding}
                          onChange={(event) =>
                            updateQaForm("hes_bcs_finding", event.target.value)
                          }
                          disabled={qaSubmitting}
                        />
                      </label>
                      <label>
                        QA result / correction decision
                        <textarea
                          rows="5"
                          maxLength="5000"
                          value={qaForm.qa_result}
                          onChange={(event) =>
                            updateQaForm("qa_result", event.target.value)
                          }
                          placeholder="Describe the QA finding and recommended correction or next action"
                          required
                          disabled={qaSubmitting}
                        />
                        <span className="qa-form-help">
                          Up to 5,000 characters; this field supports detailed
                          findings of 70 words or more.
                        </span>
                      </label>
                      <label className="failure-description">
                        Observations
                        <textarea
                          rows="4"
                          value={qaForm.observations}
                          onChange={(event) =>
                            updateQaForm("observations", event.target.value)
                          }
                          disabled={qaSubmitting}
                        />
                      </label>
                      <label className="failure-description">
                        Remarks
                        <textarea
                          rows="3"
                          value={qaForm.remarks}
                          onChange={(event) =>
                            updateQaForm("remarks", event.target.value)
                          }
                          disabled={qaSubmitting}
                        />
                      </label>
                    </div>
                    <div className="failure-form-actions">
                      <button
                        className="primary-button"
                        type="submit"
                        disabled={qaSubmitting || qaDetailsLoading || !qaDetails}
                      >
                        {qaSubmitting ? "Saving inspection..." : "Save QA Inspection"}
                      </button>
                    </div>
                  </form>
                ) : (
                  <p className="qa-readonly-notice">
                    Your role can view QA inspection details but cannot submit
                    an inspection. QA/QC or Admin access is required.
                  </p>
                )}

                {canDecideQaCase && (
                  <form
                    className="failure-form qa-inspection-form"
                    onSubmit={handleQaDecisionSubmit}
                  >
                    <h2>Step 2: Choose the Case Decision</h2>
                    <p className="qa-form-help">
                      Your saved inspection is preserved. Choose one next
                      action below; the action and its reason will be recorded
                      in the case status history.
                    </p>
                    <div className="failure-form-grid">
                      <label>
                        Next action
                        <select
                          required
                          value={qaDecisionForm.action}
                          onChange={(event) =>
                            setQaDecisionForm((form) => ({
                              ...form,
                              action: event.target.value,
                              target_user_id: ""
                            }))
                          }
                          disabled={qaDecisionSubmitting}
                        >
                          <option value="">Select an action</option>
                          <option value="close">Close Case</option>
                          <option value="return_to_field">
                            Return to Field Executive
                          </option>
                          <option value="forward_to_rd">
                            Forward to R&amp;D Team
                          </option>
                        </select>
                      </label>
                      {qaDecisionForm.action &&
                        qaDecisionForm.action !== "close" && (
                          <label>
                            Assign to
                            <select
                              required
                              value={qaDecisionForm.target_user_id}
                              onChange={(event) =>
                                setQaDecisionForm((form) => ({
                                  ...form,
                                  target_user_id: event.target.value
                                }))
                              }
                              disabled={
                                qaDecisionSubmitting || qaAssignees.length === 0
                              }
                            >
                              <option value="">Select an active user</option>
                              {qaAssignees
                                .filter((assignee) =>
                                  qaDecisionForm.action === "return_to_field"
                                    ? assignee.role_name === "Field Executive"
                                    : assignee.role_name === "R&D"
                                )
                                .map((assignee) => (
                                  <option
                                    key={assignee.user_id}
                                    value={assignee.user_id}
                                  >
                                    {assignee.name} ({assignee.role_name})
                                  </option>
                                ))}
                            </select>
                          </label>
                        )}
                      <label className="failure-description">
                        {qaDecisionForm.action === "close"
                          ? "Mandatory closure reason"
                          : "Reason"}
                        <textarea
                          rows="3"
                          maxLength="2000"
                          required
                          value={qaDecisionForm.reason}
                          onChange={(event) =>
                            setQaDecisionForm((form) => ({
                              ...form,
                              reason: event.target.value
                            }))
                          }
                          disabled={qaDecisionSubmitting}
                        />
                      </label>
                      <label className="failure-description">
                        Remarks
                        <textarea
                          rows="3"
                          maxLength="2000"
                          required={qaDecisionForm.action === "close"}
                          value={qaDecisionForm.remarks}
                          onChange={(event) =>
                            setQaDecisionForm((form) => ({
                              ...form,
                              remarks: event.target.value
                            }))
                          }
                          disabled={qaDecisionSubmitting}
                        />
                      </label>
                    </div>
                    {qaDecisionForm.action !== "close" &&
                      qaDecisionForm.action && (
                        <p className="qa-form-help">
                          Explain what field evidence is needed or why R&amp;D
                          analysis is required.
                        </p>
                      )}
                    <div className="failure-form-actions">
                      <button
                        className="primary-button"
                        type="submit"
                        disabled={
                          qaDecisionSubmitting ||
                          !qaDecisionForm.action ||
                          (qaDecisionForm.action !== "close" &&
                            qaAssignees.filter((assignee) =>
                              qaDecisionForm.action === "return_to_field"
                                ? assignee.role_name === "Field Executive"
                                : assignee.role_name === "R&D"
                            ).length === 0)
                        }
                      >
                        {qaDecisionSubmitting
                          ? "Saving decision..."
                          : "Save QA Decision"}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </section>
        ) : selectedMenu === "R&D Analysis" ? (
          <section className="qa-module">
            <div className="qa-module-heading">
              <div>
                <h2>Failure Cases for R&D Analysis</h2>
                <p>
                  Active cases assigned to you and cases with your submitted
                  analyses are available here for review.
                </p>
              </div>
              <button
                className="secondary-button"
                type="button"
                onClick={() => setRdCasesRefreshKey((key) => key + 1)}
                disabled={rdLoading}
              >
                {rdLoading ? "Refreshing..." : "Refresh cases"}
              </button>
            </div>

            {rdNotice && (
              <p className="report-success" role="status">
                {rdNotice}
              </p>
            )}
            {rdError && (
              <p className="error-message report-error" role="alert">
                {rdError}
              </p>
            )}

            <div className="failure-table-wrapper">
              <table className="failure-cases-table qa-cases-table">
                <thead>
                  <tr>
                    <th>Case number</th>
                    <th>Meter</th>
                    <th>Failure type</th>
                    <th>Severity</th>
                    <th>Current status</th>
                    <th>Latest R&D result</th>
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {rdLoading ? (
                    <tr>
                      <td colSpan="7" className="table-empty">
                        Loading failure cases...
                      </td>
                    </tr>
                  ) : rdCases.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="table-empty">
                        No failure cases found.
                      </td>
                    </tr>
                  ) : (
                    rdCases.map((item) => (
                      <tr
                        key={item.failure_id}
                        className={
                          String(item.failure_id) === rdSelectedCaseId
                            ? "qa-case-selected"
                            : ""
                        }
                      >
                        <td>{item.failure_case_no}</td>
                        <td>{item.meter_serial_no || `Meter ${item.meter_id}`}</td>
                        <td>{item.failure_type_name || "—"}</td>
                        <td>{item.severity || "—"}</td>
                        <td>{item.current_status || "—"}</td>
                        <td>{item.latest_analysis_result || "Not analysed yet"}</td>
                        <td>
                          <button
                            className="qa-select-button"
                            type="button"
                            onClick={() => {
                              setRdSelectedCaseId(String(item.failure_id));
                              setRdDetails(null);
                              setRdNotice("");
                              setRdError("");
                              setRdAttachmentError("");
                              setAttachmentPreview(null);
                              setRdForm({
                                analysis_date: "",
                                technical_observation: "",
                                log_analysis: "",
                                firmware_analysis: "",
                                analysis_result: "",
                                recommendation: "",
                                root_cause: "",
                                corrective_action: "",
                                preventive_action: ""
                              });
                            }}
                          >
                            {String(item.failure_id) === rdSelectedCaseId
                              ? "Selected"
                              : "Review"}
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {rdSelectedCaseId && (
              <div className="qa-details-grid">
                <section className="dashboard-panel qa-case-details">
                  <h2>Case and Field Evidence</h2>
                  {rdDetailsLoading ? (
                    <p>Loading case details...</p>
                  ) : rdDetails ? (
                    <>
                      <dl className="qa-detail-list">
                        <div>
                          <dt>Case number</dt>
                          <dd>{rdDetails.failureCase.failure_case_no}</dd>
                        </div>
                        <div>
                          <dt>Meter / type</dt>
                          <dd>
                            {rdDetails.failureCase.meter_serial_no || `Meter ${rdDetails.failureCase.meter_id}`}
                            {rdDetails.failureCase.meter_type
                              ? ` / ${rdDetails.failureCase.meter_type}`
                              : ""}
                          </dd>
                        </div>
                        <div>
                          <dt>Meter category / firmware</dt>
                          <dd>
                            {rdDetails.failureCase.meter_category || "—"} /{" "}
                            {rdDetails.failureCase.firmware_version || "—"}
                          </dd>
                        </div>
                        <div>
                          <dt>Utility / package</dt>
                          <dd>
                            {rdDetails.failureCase.utility || "—"} /{" "}
                            {rdDetails.failureCase.package_no || "—"}
                          </dd>
                        </div>
                        <div>
                          <dt>Project / installation date</dt>
                          <dd>
                            {rdDetails.failureCase.project_code || "—"} /{" "}
                            {formatDisplayDate(
                              rdDetails.failureCase.installation_date
                            )}
                          </dd>
                        </div>
                        <div>
                          <dt>Category / failure type</dt>
                          <dd>
                            {rdDetails.failureCase.failure_category_name || "—"}{" "}
                            / {rdDetails.failureCase.failure_type_name || "—"}
                          </dd>
                        </div>
                        <div>
                          <dt>Failure date</dt>
                          <dd>{formatDisplayDate(rdDetails.failureCase.failure_date)}</dd>
                        </div>
                        <div>
                          <dt>Severity / status</dt>
                          <dd>
                            {rdDetails.failureCase.severity || "—"} /{" "}
                            {rdDetails.failureCase.current_status || "—"}
                          </dd>
                        </div>
                        <div>
                          <dt>Reported by / assigned to</dt>
                          <dd>
                            {rdDetails.failureCase.reported_by_name || "—"} /{" "}
                            {rdDetails.failureCase.assigned_to_name || "—"}
                          </dd>
                        </div>
                        <div>
                          <dt>Reported date</dt>
                          <dd>
                            {formatDisplayDate(
                              rdDetails.failureCase.reported_date
                            )}
                          </dd>
                        </div>
                        <div>
                          <dt>Field location</dt>
                          <dd>{rdDetails.failureCase.field_location || "—"}</dd>
                        </div>
                        <div>
                          <dt>Smart-app data downloaded</dt>
                          <dd>
                            {rdDetails.failureCase.smart_app_data_downloaded == null
                              ? "—"
                              : rdDetails.failureCase.smart_app_data_downloaded
                                ? "Yes"
                                : "No"}
                          </dd>
                        </div>
                      </dl>
                      <h3>Reported failure description</h3>
                      <p>{rdDetails.failureCase.description || "No description provided."}</p>
                      <h3>Reported meter condition</h3>
                      <p>{rdDetails.failureCase.meter_condition || "—"}</p>
                      <h3>Reported connection condition</h3>
                      <p>{rdDetails.failureCase.meter_connection_condition || "—"}</p>
                      {renderCaseAttachments(
                        rdDetails.attachments,
                        setRdAttachmentError
                      )}
                      {rdAttachmentError && (
                        <p className="error-message" role="alert">
                          {rdAttachmentError}
                        </p>
                      )}
                    </>
                  ) : (
                    <p>Select a case to view its details.</p>
                  )}
                </section>

                <section className="dashboard-panel qa-history">
                  <h2>QA Findings</h2>
                  {rdDetailsLoading ? (
                    <p>Loading QA findings...</p>
                  ) : rdDetails?.qaInspections.length ? (
                    <div className="qa-history-list">
                      {rdDetails.qaInspections.map((inspection) => (
                        <article
                          className="qa-history-entry"
                          key={inspection.qa_inspection_id}
                        >
                          <div className="qa-history-heading">
                            <strong>{inspection.qa_result || "QA result not recorded"}</strong>
                            <span>{formatDisplayDate(inspection.inspection_date)}</span>
                          </div>
                          <p>Inspected by: {inspection.inspected_by_name || "User"}</p>
                          {inspection.physical_condition && <p>Physical condition: {inspection.physical_condition}</p>}
                          {inspection.wiring_condition && <p>Wiring: {inspection.wiring_condition}</p>}
                          {inspection.power_supply_status && <p>Power supply: {inspection.power_supply_status}</p>}
                          {inspection.observations && <p>Observations: {inspection.observations}</p>}
                          {inspection.hes_bcs_finding && <p>HES/BCS finding: {inspection.hes_bcs_finding}</p>}
                          {inspection.remarks && <p>Remarks: {inspection.remarks}</p>}
                        </article>
                      ))}
                    </div>
                  ) : (
                    <p>No QA findings are recorded for this case.</p>
                  )}
                </section>

                <section className="dashboard-panel qa-history">
                  <h2>Previous R&D Analyses</h2>
                  {rdDetailsLoading ? (
                    <p>Loading previous analyses...</p>
                  ) : rdDetails?.analyses.length ? (
                    <div className="qa-history-list">
                      {rdDetails.analyses.map((analysis) => (
                        <article
                          className="qa-history-entry"
                          key={analysis.rd_analysis_id}
                        >
                          <div className="qa-history-heading">
                            <strong>{analysis.analysis_result || "Analysis result not recorded"}</strong>
                            <span>{formatDisplayDate(analysis.analysis_date)}</span>
                          </div>
                          <p>Analysed by: {analysis.analysed_by_name || "User"}</p>
                          {analysis.technical_observation && <p>Technical observation: {analysis.technical_observation}</p>}
                          {analysis.log_analysis && <p>Log analysis: {analysis.log_analysis}</p>}
                          {analysis.firmware_analysis && <p>Firmware analysis: {analysis.firmware_analysis}</p>}
                          {analysis.recommendation && <p>Recommendation: {analysis.recommendation}</p>}
                          {analysis.root_cause && <p>Root cause: {analysis.root_cause}</p>}
                          {analysis.corrective_action && <p>Corrective action: {analysis.corrective_action}</p>}
                          {analysis.preventive_action && <p>Preventive action: {analysis.preventive_action}</p>}
                        </article>
                      ))}
                    </div>
                  ) : (
                    <p>No previous R&D analyses for this case.</p>
                  )}
                </section>

                {canWriteRdAnalysis ? (
                  <form className="failure-form qa-inspection-form" onSubmit={handleRdSubmit}>
                    <h2>Record an R&amp;D Analysis</h2>
                    <p className="qa-form-help">
                      Only R&amp;D and Admin accounts can save analyses. Root cause
                      and action fields are included within this R&amp;D analysis.
                    </p>
                    <div className="failure-form-grid">
                      <label>
                        Analysis date and time
                        <input
                          type="datetime-local"
                          value={rdForm.analysis_date}
                          onChange={(event) => updateRdForm("analysis_date", event.target.value)}
                          required
                          disabled={rdSubmitting}
                        />
                      </label>
                      <label>
                        Analysis result
                        <input
                          value={rdForm.analysis_result}
                          onChange={(event) => updateRdForm("analysis_result", event.target.value)}
                          maxLength="100"
                          required
                          disabled={rdSubmitting}
                        />
                      </label>
                      <label>
                        Technical observation
                        <textarea
                          rows="3"
                          value={rdForm.technical_observation}
                          onChange={(event) => updateRdForm("technical_observation", event.target.value)}
                          disabled={rdSubmitting}
                        />
                      </label>
                      <label>
                        Log analysis
                        <textarea
                          rows="3"
                          value={rdForm.log_analysis}
                          onChange={(event) => updateRdForm("log_analysis", event.target.value)}
                          disabled={rdSubmitting}
                        />
                      </label>
                      <label>
                        Firmware analysis
                        <textarea
                          rows="3"
                          value={rdForm.firmware_analysis}
                          onChange={(event) => updateRdForm("firmware_analysis", event.target.value)}
                          disabled={rdSubmitting}
                        />
                      </label>
                      <label>
                        Recommendation
                        <textarea
                          rows="3"
                          value={rdForm.recommendation}
                          onChange={(event) => updateRdForm("recommendation", event.target.value)}
                          disabled={rdSubmitting}
                        />
                      </label>
                      <label>
                        Root cause (analysis note)
                        <textarea
                          rows="3"
                          value={rdForm.root_cause}
                          onChange={(event) => updateRdForm("root_cause", event.target.value)}
                          disabled={rdSubmitting}
                        />
                      </label>
                      <label>
                        Proposed corrective action
                        <textarea
                          rows="3"
                          value={rdForm.corrective_action}
                          onChange={(event) => updateRdForm("corrective_action", event.target.value)}
                          disabled={rdSubmitting}
                        />
                      </label>
                      <label className="failure-description">
                        Proposed preventive action
                        <textarea
                          rows="3"
                          value={rdForm.preventive_action}
                          onChange={(event) => updateRdForm("preventive_action", event.target.value)}
                          disabled={rdSubmitting}
                        />
                      </label>
                    </div>
                    <div className="failure-form-actions">
                      <button
                        className="primary-button"
                        type="submit"
                        disabled={rdSubmitting || rdDetailsLoading || !rdDetails}
                      >
                        {rdSubmitting ? "Saving analysis..." : "Save R&D Analysis"}
                      </button>
                    </div>
                  </form>
                ) : (
                  <p className="qa-readonly-notice">
                    This submitted analysis is available for review only. The
                    case must be assigned to your R&amp;D account and returned
                    to an active R&amp;D status before another analysis can be
                    submitted.
                  </p>
                )}
              </div>
            )}
          </section>
        ) : selectedMenu === "Root Cause" ? (
          <section className="qa-module">
            <div className="qa-module-heading">
              <div>
                <h2>Root Cause and Corrective Action</h2>
                <p>
                  Each saved finding is appended to the selected case’s history.
                  R&D, Admin, and HOD users can add records.
                </p>
              </div>
              <button
                className="secondary-button"
                type="button"
                onClick={() => setRootCasesRefreshKey((key) => key + 1)}
                disabled={rootLoading}
              >
                {rootLoading ? "Refreshing..." : "Refresh cases"}
              </button>
            </div>

            {rootNotice && (
              <p className="report-success" role="status">
                {rootNotice}
              </p>
            )}
            {rootError && (
              <p className="error-message report-error" role="alert">
                {rootError}
              </p>
            )}

            <div className="failure-table-wrapper">
              <table className="failure-cases-table qa-cases-table">
                <thead>
                  <tr>
                    <th>Case number</th>
                    <th>Meter</th>
                    <th>Failure type</th>
                    <th>Severity</th>
                    <th>Status</th>
                    <th>Latest root cause</th>
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {rootLoading ? (
                    <tr>
                      <td colSpan="7" className="table-empty">
                        Loading failure cases...
                      </td>
                    </tr>
                  ) : rootCases.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="table-empty">
                        No failure cases found.
                      </td>
                    </tr>
                  ) : (
                    rootCases.map((item) => (
                      <tr
                        key={item.failure_id}
                        className={
                          String(item.failure_id) === rootSelectedCaseId
                            ? "qa-case-selected"
                            : ""
                        }
                      >
                        <td>{item.failure_case_no}</td>
                        <td>{item.meter_serial_no || `Meter ${item.meter_id}`}</td>
                        <td>{item.failure_type_name || "—"}</td>
                        <td>{item.severity || "—"}</td>
                        <td>{item.current_status || "—"}</td>
                        <td>
                          {item.latest_root_cause_description || "Not recorded"}
                        </td>
                        <td>
                          <button
                            className="qa-select-button"
                            type="button"
                            onClick={() => {
                              setRootSelectedCaseId(String(item.failure_id));
                              setRootDetails(null);
                              setRootError("");
                              setRootNotice("");
                              setRootForm({
                                root_cause_category: "",
                                root_cause_description: "",
                                corrective_action: "",
                                preventive_action: ""
                              });
                            }}
                          >
                            {String(item.failure_id) === rootSelectedCaseId
                              ? "Selected"
                              : "Review"}
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {rootSelectedCaseId && (
              <div className="qa-details-grid">
                <section className="dashboard-panel qa-case-details">
                  <h2>Selected Failure Case</h2>
                  {rootDetailsLoading ? (
                    <p>Loading case details...</p>
                  ) : rootDetails ? (
                    <>
                      <dl className="qa-detail-list">
                        <div>
                          <dt>Case number</dt>
                          <dd>{rootDetails.failureCase.failure_case_no}</dd>
                        </div>
                        <div>
                          <dt>Meter</dt>
                          <dd>
                            {rootDetails.failureCase.meter_serial_no ||
                              `Meter ${rootDetails.failureCase.meter_id}`}
                          </dd>
                        </div>
                        <div>
                          <dt>Failure type</dt>
                          <dd>{rootDetails.failureCase.failure_type_name || "—"}</dd>
                        </div>
                        <div>
                          <dt>Severity / current status</dt>
                          <dd>
                            {rootDetails.failureCase.severity || "—"} /{" "}
                            {rootDetails.failureCase.current_status || "—"}
                          </dd>
                        </div>
                        <div>
                          <dt>Field location</dt>
                          <dd>{rootDetails.failureCase.field_location || "—"}</dd>
                        </div>
                      </dl>
                      <h3>Failure description</h3>
                      <p>
                        {rootDetails.failureCase.description ||
                          "No description provided."}
                      </p>
                    </>
                  ) : (
                    <p>Select a case to view its details.</p>
                  )}
                </section>

                <section className="dashboard-panel qa-history">
                  <h2>Root-Cause and Action History</h2>
                  {rootDetailsLoading ? (
                    <p>Loading root-cause history...</p>
                  ) : rootDetails?.rootCauses.length ? (
                    <div className="qa-history-list">
                      {rootDetails.rootCauses.map((record) => (
                        <article
                          className="qa-history-entry"
                          key={record.root_cause_id}
                        >
                          <div className="qa-history-heading">
                            <strong>
                              {record.root_cause_category || "Root cause"}
                            </strong>
                            <span>{formatDisplayDate(record.identified_date)}</span>
                          </div>
                          <p>
                            Identified by: {record.identified_by_name || "User"}
                          </p>
                          <p>
                            Root cause: {record.root_cause_description}
                          </p>
                          {record.corrective_action && (
                            <p>Corrective action: {record.corrective_action}</p>
                          )}
                          {record.preventive_action && (
                            <p>Preventive action: {record.preventive_action}</p>
                          )}
                        </article>
                      ))}
                    </div>
                  ) : (
                    <p>No root-cause records for this case yet.</p>
                  )}
                </section>

                {canSubmitRootCause ? (
                  <form
                    className="failure-form qa-inspection-form"
                    onSubmit={handleRootSubmit}
                  >
                    <h2>Add a Root-Cause Finding</h2>
                    <p className="qa-form-help">
                      Saving adds a dated history record and does not change the
                      case status. The identified-by user is taken from your
                      verified login.
                    </p>
                    <div className="failure-form-grid">
                      <label>
                        Root-cause category (optional)
                        <input
                          value={rootForm.root_cause_category}
                          onChange={(event) =>
                            updateRootForm(
                              "root_cause_category",
                              event.target.value
                            )
                          }
                          maxLength="100"
                          disabled={rootSubmitting}
                        />
                      </label>
                      <label className="failure-description">
                        Root-cause description
                        <textarea
                          rows="4"
                          value={rootForm.root_cause_description}
                          onChange={(event) =>
                            updateRootForm(
                              "root_cause_description",
                              event.target.value
                            )
                          }
                          required
                          disabled={rootSubmitting}
                        />
                      </label>
                      <label>
                        Corrective action
                        <textarea
                          rows="3"
                          value={rootForm.corrective_action}
                          onChange={(event) =>
                            updateRootForm("corrective_action", event.target.value)
                          }
                          disabled={rootSubmitting}
                        />
                      </label>
                      <label>
                        Preventive action
                        <textarea
                          rows="3"
                          value={rootForm.preventive_action}
                          onChange={(event) =>
                            updateRootForm("preventive_action", event.target.value)
                          }
                          disabled={rootSubmitting}
                        />
                      </label>
                    </div>
                    <div className="failure-form-actions">
                      <button
                        className="primary-button"
                        type="submit"
                        disabled={
                          rootSubmitting ||
                          rootDetailsLoading ||
                          !rootDetails
                        }
                      >
                        {rootSubmitting ? "Saving record..." : "Save Root-Cause Record"}
                      </button>
                    </div>
                  </form>
                ) : (
                  <p className="qa-readonly-notice">
                    Your role can view root-cause history but cannot add a
                    record. R&D, Admin, or HOD access is required.
                  </p>
                )}
              </div>
            )}
          </section>
        ) : selectedMenu === "Status Tracking" ? (
          <section className="qa-module">
            <div className="qa-module-heading">
              <div>
                <h2>Failure Case Status Tracking</h2>
                <p>
                  Current status and change history are shown below. Only Admin
                  and HOD users can update status; reopening is permitted.
                </p>
              </div>
              <button
                className="secondary-button"
                type="button"
                onClick={() => setStatusCasesRefreshKey((key) => key + 1)}
                disabled={statusLoading}
              >
                {statusLoading ? "Refreshing..." : "Refresh cases"}
              </button>
            </div>

            {statusNotice && (
              <p className="report-success" role="status">
                {statusNotice}
              </p>
            )}
            {statusError && (
              <p className="error-message report-error" role="alert">
                {statusError}
              </p>
            )}

            <div className="failure-table-wrapper">
              <table className="failure-cases-table qa-cases-table">
                <thead>
                  <tr>
                    <th>Case number</th>
                    <th>Meter</th>
                    <th>Failure type</th>
                    <th>Severity</th>
                    <th>Current status</th>
                    <th>Reported date</th>
                    <th>History</th>
                  </tr>
                </thead>
                <tbody>
                  {statusLoading ? (
                    <tr>
                      <td colSpan="7" className="table-empty">
                        Loading failure cases...
                      </td>
                    </tr>
                  ) : statusCases.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="table-empty">
                        No failure cases found.
                      </td>
                    </tr>
                  ) : (
                    statusCases.map((item) => (
                      <tr
                        key={item.failure_id}
                        className={
                          String(item.failure_id) === statusSelectedCaseId
                            ? "qa-case-selected"
                            : ""
                        }
                      >
                        <td>{item.failure_case_no}</td>
                        <td>{item.meter_serial_no || `Meter ${item.meter_id}`}</td>
                        <td>{item.failure_type_name || "—"}</td>
                        <td>{item.severity || "—"}</td>
                        <td>{item.current_status || "—"}</td>
                        <td>{formatDisplayDate(item.reported_date)}</td>
                        <td>
                          <button
                            className="qa-select-button"
                            type="button"
                            onClick={() => {
                              setStatusSelectedCaseId(String(item.failure_id));
                              setStatusDetails(null);
                              setStatusError("");
                              setStatusNotice("");
                            }}
                          >
                            {String(item.failure_id) === statusSelectedCaseId
                              ? "Selected"
                              : "View history"}
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {statusSelectedCaseId && (
              <div className="qa-details-grid">
                <section className="dashboard-panel qa-history">
                  <h2>Status Change History</h2>
                  {statusDetailsLoading ? (
                    <p>Loading status history...</p>
                  ) : statusDetails?.history.length ? (
                    <div className="qa-history-list">
                      {statusDetails.history.map((entry) => (
                        <article
                          className="qa-history-entry"
                          key={entry.status_history_id}
                        >
                          <div className="qa-history-heading">
                            <strong>
                              {entry.previous_status || "—"} →{" "}
                              {entry.new_status || entry.previous_status || "—"}
                            </strong>
                            <span>{formatDisplayDate(entry.changed_at)}</span>
                          </div>
                          <p>Changed by: {entry.changed_by_name || "User"}</p>
                          {entry.remarks && <p>Remarks: {entry.remarks}</p>}
                        </article>
                      ))}
                    </div>
                  ) : (
                    <p>No status history for this case yet.</p>
                  )}
                </section>

                {["Admin", "HOD"].includes(currentUser.role_name) ? (
                  <form
                    className="failure-form qa-inspection-form"
                    onSubmit={handleStatusSubmit}
                  >
                    <h2>Update Case Status</h2>
                    <p className="qa-form-help">
                      Status changes and history are saved together. Closed
                      cases may be reopened as Open or Under Investigation.
                    </p>
                    <div className="failure-form-grid">
                      <label>
                        New status
                        <select
                          value={statusForm.new_status}
                          onChange={(event) =>
                            setStatusForm((form) => ({
                              ...form,
                              new_status: event.target.value
                            }))
                          }
                          required
                          disabled={statusSubmitting || statusDetailsLoading}
                        >
                          <option value="">Select a status</option>
                          {["Open", "Under Investigation", "Closed"].map(
                            (status) => (
                              <option key={status} value={status}>
                                {status}
                              </option>
                            )
                          )}
                        </select>
                      </label>
                      <label>
                        Change remarks (optional)
                        <textarea
                          rows="3"
                          value={statusForm.remarks}
                          onChange={(event) =>
                            setStatusForm((form) => ({
                              ...form,
                              remarks: event.target.value
                            }))
                          }
                          disabled={statusSubmitting}
                        />
                      </label>
                    </div>
                    <div className="failure-form-actions">
                      <button
                        className="primary-button"
                        type="submit"
                        disabled={
                          statusSubmitting ||
                          statusDetailsLoading ||
                          !statusDetails ||
                          statusForm.new_status ===
                            statusDetails.failureCase.current_status
                        }
                      >
                        {statusSubmitting ? "Updating status..." : "Update Status"}
                      </button>
                    </div>
                  </form>
                ) : (
                  <p className="qa-readonly-notice">
                    Your role can view status history but cannot change a
                    case’s status. Admin or HOD access is required.
                  </p>
                )}
              </div>
            )}
          </section>
        ) : selectedMenu === "Reports" ? (
          <section className="reports-module">
            <div className="reports-module-heading">
              <div>
                <h2>Failure Reports Summary</h2>
                <p>
                  Case counts are based on failure records and distinct cases
                  with workflow history.
                </p>
              </div>
              <div className="reports-actions">
                <button
                  className="secondary-button"
                  type="button"
                  onClick={() => downloadReport("csv")}
                  disabled={reportsPageLoading}
                >
                  Download CSV
                </button>
                <button
                  className="secondary-button"
                  type="button"
                  onClick={() =>
                    setReportsPageRefreshKey((key) => key + 1)
                  }
                  disabled={reportsPageLoading}
                >
                  {reportsPageLoading ? "Refreshing..." : "Refresh reports"}
                </button>
              </div>
            </div>

            {reportsPageError && (
              <p className="error-message report-error" role="alert">
                {reportsPageError}
              </p>
            )}

            <section className="reports-total-card">
              <span>Total failure cases</span>
              <strong>
                {reportsPageLoading
                  ? "..."
                  : reportsSummary?.total_cases ?? "—"}
              </strong>
              <p>
                {reportsPageError
                  ? "Reports unavailable"
                  : "Current total from the failure cases table"}
              </p>
            </section>

            {reportsSummary && (
              <>
                <div className="reports-matrix-grid">
                  <section className="reports-matrix-card">
                    <h3>Current Status Matrix</h3>
                    {renderSummaryTable(reportsSummary.status_breakdown)}
                  </section>
                  <section className="reports-matrix-card">
                    <h3>Severity Matrix</h3>
                    {renderSummaryTable(reportsSummary.severity_breakdown)}
                  </section>
                  <section className="reports-matrix-card">
                    <h3>Failure Category Matrix</h3>
                    {renderSummaryTable(reportsSummary.category_breakdown)}
                  </section>
                  <section className="reports-matrix-card">
                    <h3>Monthly Reporting Matrix</h3>
                    {renderSummaryTable(
                      reportsSummary.monthly_trend.map((entry) => ({
                        label: new Date(
                          `${entry.month}-01T00:00:00`
                        ).toLocaleDateString(undefined, {
                          month: "long",
                          year: "numeric"
                        }),
                        count: entry.count
                      }))
                    )}
                  </section>
                  <section className="reports-matrix-card">
                    <h3>Workflow Coverage Matrix</h3>
                    {renderSummaryTable(reportsSummary.workflow_coverage)}
                  </section>
                </div>

                <section className="reports-detailed-matrix">
                  <div className="reports-detailed-heading">
                    <div>
                      <h3>Detailed Case Matrix</h3>
                      <p>
                        Complete supervisory and analysis details for every
                        failure case.
                      </p>
                    </div>
                    <span>{reportCases.length} case(s)</span>
                  </div>
                  {reportCases.length === 0 ? (
                    <p className="reports-empty">
                      No detailed failure-case records are available.
                    </p>
                  ) : (
                    <div className="reports-table-wrapper">
                      <table className="reports-detail-table">
                        <thead>
                          <tr>
                            <th>Case</th>
                            <th>Status</th>
                            <th>Meter / Category</th>
                            <th>Failure Details</th>
                            <th>QA Findings</th>
                            <th>R&amp;D / Root Cause</th>
                            <th>Assigned To</th>
                          </tr>
                        </thead>
                        <tbody>
                          {reportCases.map((reportCase) => (
                            <tr key={reportCase.failure_id}>
                              <td>
                                <strong>{reportCase.failure_case_no}</strong>
                                <span>
                                  {formatDisplayDate(reportCase.failure_date)}
                                </span>
                              </td>
                              <td>
                                <strong>{reportCase.current_status || "Unspecified"}</strong>
                                <span>{reportCase.severity || "Unspecified"} severity</span>
                              </td>
                              <td>
                                <strong>{reportCase.meter_serial_no || "Not recorded"}</strong>
                                <span>{reportCase.failure_category_name || "Unspecified"}</span>
                                <span>{reportCase.failure_type_name || "Unspecified"}</span>
                                <span>
                                  {reportCase.meter_type || "Type not recorded"} /{" "}
                                  {reportCase.meter_category || "Category not recorded"}
                                </span>
                              </td>
                              <td>
                                <span>{reportCase.field_location || "Location not recorded"}</span>
                                <p>{reportCase.description || "Description not recorded"}</p>
                                <p>
                                  Meter condition: {reportCase.meter_condition || "Not recorded"}
                                </p>
                                <p>
                                  Connection: {reportCase.meter_connection_condition || "Not recorded"}
                                </p>
                                <p>
                                  Smart-app data:{" "}
                                  {reportCase.smart_app_data_downloaded == null
                                    ? "Not recorded"
                                    : reportCase.smart_app_data_downloaded
                                      ? "Yes"
                                      : "No"}
                                </p>
                              </td>
                              <td>
                                {Array.isArray(reportCase.qa_findings) &&
                                reportCase.qa_findings.length > 0
                                  ? reportCase.qa_findings.map((item, index) => (
                                      <p key={index}>
                                        <strong>
                                          QA: {item.inspected_by || "Inspector"} ·{" "}
                                          {formatDisplayDate(item.inspection_date)}
                                        </strong>
                                        <br />
                                        Result: {item.qa_result || "Not recorded"}
                                        <br />
                                        Physical / wiring / power:{" "}
                                        {[item.physical_condition, item.wiring_condition, item.power_supply_status]
                                          .map((value) => value || "Not recorded")
                                          .join(" / ")}
                                        <br />
                                        HES/BCS: {item.hes_bcs_finding || "Not recorded"}
                                        <br />
                                        Observations: {item.observations || "Not recorded"}
                                        <br />
                                        Remarks: {item.remarks || "Not recorded"}
                                      </p>
                                    ))
                                  : <span>Not recorded</span>}
                              </td>
                              <td>
                                {Array.isArray(reportCase.rd_findings) &&
                                reportCase.rd_findings.length > 0
                                  ? reportCase.rd_findings.map((item, index) => (
                                      <p key={index}>
                                        <strong>
                                          R&amp;D: {item.analysed_by || "Engineer"} ·{" "}
                                          {formatDisplayDate(item.analysis_date)}
                                        </strong>
                                        <br />
                                        Result: {item.analysis_result || "Not recorded"}
                                        <br />
                                        Technical: {item.technical_observation || "Not recorded"}
                                        <br />
                                        Log: {item.log_analysis || "Not recorded"}
                                        <br />
                                        Firmware: {item.firmware_analysis || "Not recorded"}
                                        <br />
                                        Root cause: {item.root_cause || "Not recorded"}
                                        <br />
                                        Recommendation: {item.recommendation || "Not recorded"}
                                        <br />
                                        Corrective: {item.corrective_action || "Not recorded"}
                                        <br />
                                        Preventive: {item.preventive_action || "Not recorded"}
                                      </p>
                                    ))
                                  : <span>R&amp;D not recorded</span>}
                                {Array.isArray(reportCase.root_cause_findings) &&
                                  reportCase.root_cause_findings.length > 0 &&
                                  reportCase.root_cause_findings.map((item, index) => (
                                    <p key={index}>
                                      <strong>
                                        Root cause: {item.root_cause_category || "Unspecified"}
                                      </strong>
                                      <br />
                                      {item.root_cause_description || "Not recorded"}
                                      <br />
                                      Corrective: {item.corrective_action || "Not recorded"}
                                      <br />
                                      Preventive: {item.preventive_action || "Not recorded"}
                                    </p>
                                  ))}
                                {Array.isArray(reportCase.status_history) &&
                                  reportCase.status_history.map((item, index) => (
                                    <p key={`history-${index}`}>
                                      <strong>Status:</strong>{" "}
                                      {item.status || "Unknown"} →{" "}
                                      {item.new_status || item.status || "Unknown"}
                                      <br />
                                      {item.changed_by || "Unknown"} ·{" "}
                                      {formatDisplayDate(item.changed_at)}
                                      <br />
                                      {item.remarks || "No remarks"}
                                    </p>
                                  ))}
                              </td>
                              <td>
                                <strong>{reportCase.assigned_to || "Not assigned"}</strong>
                                <span>Reported by {reportCase.reported_by || "Unknown"}</span>
                                <span>
                                  Reported: {formatDisplayDate(reportCase.reported_date)}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
                <p className="reports-method-note">
                  Workflow coverage counts distinct cases with at least one
                  inspection, analysis, or root-cause record. Repeated entries
                  for a case do not increase its case count. Monthly totals use
                  the failure date and cover the current month plus the
                  previous five months.
                </p>
              </>
            )}
          </section>
        ) : selectedMenu === "User Management" &&
          currentUser.role_name === "Admin" ? (
          <UserManagement token={token} currentUser={currentUser} />
        ) : (
          <section className="dashboard-panel placeholder-panel">
            <h2>{selectedMenu}</h2>
            <p>
              This screen is planned for the next development stage.
            </p>
            <p>
              Your login is working. We will build this screen and
              connect it to the database step by step.
            </p>
            <button
              className="login-button return-button"
              type="button"
              onClick={() => setSelectedMenu("Dashboard")}
            >
              Return to Dashboard
            </button>
          </section>
        )}
      </main>
    </div>
  );
}

export default App;