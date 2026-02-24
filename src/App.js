import React, { useEffect, useState } from "react";

const BASE_URL =
  "https://botfilter-h5ddh6dye8exb7ha.centralus-01.azurewebsites.net";

const MY_EMAIL = "luqueagustindev@gmail.com";

function App() {
  const [jobs, setJobs] = useState([]);
  const [repoUrls, setRepoUrls] = useState({});

  const [candidate, setCandidate] = useState(null);

  const [jobsLoading, setJobsLoading] = useState(false);
  const [jobsError, setJobsError] = useState("");

  const [candidateLoading, setCandidateLoading] = useState(false);
  const [candidateError, setCandidateError] = useState("");

  const [submittingByJob, setSubmittingByJob] = useState({});
  const [statusByJob, setStatusByJob] = useState({});

  useEffect(() => {
    let cancelled = false;

    async function init() {
      setJobsLoading(true);
      setCandidateLoading(true);
      setJobsError("");
      setCandidateError("");

      try {
        const [jobsRes, candRes] = await Promise.all([
          fetch(`${BASE_URL}/api/jobs/get-list`),
          fetch(
            `${BASE_URL}/api/candidate/get-by-email?email=${encodeURIComponent(
              MY_EMAIL
            )}`
          ),
        ]);

        if (!jobsRes.ok) throw new Error(`Jobs HTTP ${jobsRes.status}`);
        const jobsData = await jobsRes.json();
        if (!cancelled) setJobs(Array.isArray(jobsData) ? jobsData : []);

        if (!candRes.ok) throw new Error(`Candidate HTTP ${candRes.status}`);
        const candData = await candRes.json();
        if (!cancelled) setCandidate(candData);
      } catch (e) {
        if (!cancelled) {
          setJobsError("No se pudieron cargar las posiciones (Step 3).");
          setCandidateError("No se pudieron cargar tus datos (Step 2).");
        }
      } finally {
        if (!cancelled) {
          setJobsLoading(false);
          setCandidateLoading(false);
        }
      }
    }

    init();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleInputChange = (jobId, value) => {
    setRepoUrls((prev) => ({ ...prev, [jobId]: value }));
  };

  // Normaliza URL: quita espacios, .git y slash final
  const normalizeRepoUrl = (url) =>
    String(url || "")
      .trim()
      .replace(/\.git$/i, "")
      .replace(/\/+$/, "");

  // Valida que sea URL de repo (no perfil)
  const isGithubRepoUrl = (url) =>
    /^https:\/\/github\.com\/[^/]+\/[^/]+$/.test(url);

  const handleSubmit = async (jobId) => {
    const repoUrl = normalizeRepoUrl(repoUrls[jobId]);

    if (!repoUrl) {
      setStatusByJob((prev) => ({
        ...prev,
        [jobId]: { type: "error", message: "Ingresá la URL del repo." },
      }));
      return;
    }

    if (!isGithubRepoUrl(repoUrl)) {
      setStatusByJob((prev) => ({
        ...prev,
        [jobId]: {
          type: "error",
          message:
            "Pegá la URL del repo (ej: https://github.com/usuario/repositorio).",
        },
      }));
      return;
    }

    // Importante: incluir applicationId por si el backend lo valida internamente
    if (!candidate?.uuid || !candidate?.candidateId || !candidate?.applicationId) {
      setStatusByJob((prev) => ({
        ...prev,
        [jobId]: { type: "error", message: "Faltan datos del candidato." },
      }));
      return;
    }

    setSubmittingByJob((prev) => ({ ...prev, [jobId]: true }));
    setStatusByJob((prev) => ({ ...prev, [jobId]: null }));

    try {
      const res = await fetch(`${BASE_URL}/api/candidate/apply-to-job`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          uuid: candidate.uuid,
          candidateId: candidate.candidateId,
          applicationId: candidate.applicationId,
          jobId: jobId, // sin String() por validación estricta posible
          repoUrl,
        }),
      });

      const raw = await res.text();
      let data = null;
      try {
        data = raw ? JSON.parse(raw) : null;
      } catch {
        data = null;
      }

      if (res.ok) {
        setStatusByJob((prev) => ({
          ...prev,
          [jobId]: { type: "success", message: "Postulación enviada (ok: true)." },
        }));
      } else {
        const msg =
          data?.message || data?.error || raw || `Error al enviar (HTTP ${res.status}).`;
        setStatusByJob((prev) => ({
          ...prev,
          [jobId]: { type: "error", message: msg },
        }));
      }
    } catch (e) {
      setStatusByJob((prev) => ({
        ...prev,
        [jobId]: { type: "error", message: "Error de red al intentar enviar." },
      }));
    } finally {
      setSubmittingByJob((prev) => ({ ...prev, [jobId]: false }));
    }
  };

  const styles = {
    container: {
      padding: 20,
      fontFamily: "Arial, sans-serif",
      maxWidth: 800,
      margin: "0 auto",
    },
    topInfo: {
      border: "1px solid #eee",
      background: "#fafafa",
      padding: 12,
      borderRadius: 8,
      marginBottom: 16,
      fontSize: 14,
      lineHeight: 1.4,
    },
    card: {
      border: "1px solid #ddd",
      padding: 15,
      marginBottom: 15,
      borderRadius: 8,
      background: "#fff",
    },
    input: {
      padding: 8,
      width: "60%",
      marginRight: 10,
      borderRadius: 4,
      border: "1px solid #ccc",
    },
    button: {
      padding: "8px 15px",
      background: "#007bff",
      color: "white",
      border: "none",
      borderRadius: 4,
      cursor: "pointer",
    },
    statusOk: { marginTop: 8, color: "#1a7f37", fontSize: 14 },
    statusErr: { marginTop: 8, color: "#d1242f", fontSize: 14 },
    subtle: { color: "#666" },
  };

  const ready =
    !jobsLoading && !candidateLoading && !jobsError && !candidateError;

  return (
    <div style={styles.container}>
      <h1>Lista de Posiciones</h1>

      <div style={styles.topInfo}>
        <div>
          <strong>Email (Step 2):</strong>{" "}
          <span style={styles.subtle}>{MY_EMAIL}</span>
        </div>

        <div>
          <strong>Candidate:</strong>{" "}
          {candidateLoading ? (
            <span style={styles.subtle}>Cargando...</span>
          ) : candidate ? (
            <span style={styles.subtle}>
              {candidate.firstName} {candidate.lastName} — {candidate.email}
            </span>
          ) : (
            <span style={styles.subtle}>No disponible</span>
          )}
        </div>

        {candidate && (
          <div style={styles.subtle}>
            uuid: {candidate.uuid} · candidateId: {candidate.candidateId} ·
            applicationId: {candidate.applicationId}
          </div>
        )}
      </div>

      {jobsLoading && <p>Cargando posiciones...</p>}
      {jobsError && <p style={styles.statusErr}>{jobsError}</p>}
      {candidateError && <p style={styles.statusErr}>{candidateError}</p>}

      {ready && jobs.length === 0 && <p>No hay posiciones disponibles.</p>}

      {jobs.map((job) => {
        const isSubmitting = !!submittingByJob[job.id];
        const status = statusByJob[job.id];

        return (
          <div key={job.id} style={styles.card}>
            <h3>{job.title}</h3>

            <div style={{ display: "flex", alignItems: "center" }}>
              <input
                type="text"
                placeholder="URL de tu repo GitHub (sin .git)"
                value={repoUrls[job.id] || ""}
                onChange={(e) => handleInputChange(job.id, e.target.value)}
                style={styles.input}
                disabled={!ready || isSubmitting}
              />

              <button
                onClick={() => handleSubmit(job.id)}
                disabled={!ready || isSubmitting}
                style={{
                  ...styles.button,
                  background: !ready || isSubmitting ? "#ccc" : "#007bff",
                  cursor: !ready || isSubmitting ? "not-allowed" : "pointer",
                }}
              >
                {isSubmitting ? "Enviando..." : "Submit"}
              </button>
            </div>

            {status?.type === "success" && (
              <div style={styles.statusOk}>{status.message}</div>
            )}
            {status?.type === "error" && (
              <div style={styles.statusErr}>{status.message}</div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default App;