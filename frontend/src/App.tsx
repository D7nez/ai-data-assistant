import React, { useState, useRef, useEffect } from 'react'
import axios from 'axios'

// ─── Types ────────────────────────────────────────────────────────────────────
interface QueryResult {
  sql: string
  results: Record<string, any>[]
  explanation: string
  query_fingerprint: string
  confidence: number
  rows_returned: number
  execution_time_ms: number
  security_check: { passed: boolean; component: string }
}

interface AuditEntry {
  id: number
  naturalQuery: string
  generatedSql: string
  status: 'SUCCESS' | 'ERROR' | 'BLOCKED'
  confidence: number
  rowsReturned: number
  executionTimeMs: number
  createdAt: string
}

type Tab = 'query' | 'audit'

// ─── Suggestions ──────────────────────────────────────────────────────────────
const SUGGESTIONS = [
  'Total revenue from Riyadh users in 2025',
  'Count of completed orders per city',
  'Average order amount by status',
  'Users with most orders this year',
  'Total pending orders amount',
  'Top 5 users by total spending',
]

// ─── Confidence Badge ─────────────────────────────────────────────────────────
function ConfidenceBadge({ score }: { score: number }) {
  const pct = Math.round(score * 100)
  const color = pct >= 85 ? '#00ff88' : pct >= 65 ? '#ffb800' : '#ff4444'
  const label = pct >= 85 ? 'HIGH' : pct >= 65 ? 'MEDIUM' : 'LOW'
  return (
    <div style={{
      display: 'inline-flex', alignItems: 'center', gap: 8,
      background: `${color}18`, border: `1px solid ${color}40`,
      borderRadius: 4, padding: '4px 10px', fontFamily: 'var(--font-mono)',
      fontSize: 11,
    }}>
      <div style={{
        width: 6, height: 6, borderRadius: '50%',
        background: color, boxShadow: `0 0 6px ${color}`,
      }} />
      <span style={{ color, fontWeight: 700 }}>{pct}% {label}</span>
    </div>
  )
}

// ─── Results Table ────────────────────────────────────────────────────────────
function ResultsTable({ data }: { data: Record<string, any>[] }) {
  if (!data || data.length === 0) return (
    <div style={{ padding: 32, textAlign: 'center', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', fontSize: 13 }}>
      — no rows returned —
    </div>
  )
  const cols = Object.keys(data[0])
  return (
    <div style={{ overflowX: 'auto' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontFamily: 'var(--font-mono)', fontSize: 12 }}>
        <thead>
          <tr>
            {cols.map(c => (
              <th key={c} style={{
                textAlign: 'left', padding: '10px 14px',
                background: 'var(--surface)', color: 'var(--accent)',
                borderBottom: '1px solid var(--border-bright)',
                fontWeight: 700, letterSpacing: '0.08em',
                textTransform: 'uppercase', whiteSpace: 'nowrap',
              }}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((row, i) => (
            <tr key={i} style={{
              background: i % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.02)',
              transition: 'background 0.15s',
            }}
              onMouseEnter={e => (e.currentTarget.style.background = 'var(--accent-dim)')}
              onMouseLeave={e => (e.currentTarget.style.background = i % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.02)')}
            >
              {cols.map(c => (
                <td key={c} style={{
                  padding: '9px 14px',
                  borderBottom: '1px solid var(--border)',
                  color: 'var(--text)', wordBreak: 'break-all',
                }}>
                  {row[c] === null ? <span style={{ color: 'var(--text-dim)' }}>NULL</span>
                    : typeof row[c] === 'number' ? <span style={{ color: 'var(--accent-green)' }}>{row[c]}</span>
                      : String(row[c])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// ─── SQL Block ────────────────────────────────────────────────────────────────
function SQLBlock({ sql }: { sql: string }) {
  const [copied, setCopied] = useState(false)
  const copy = () => {
    navigator.clipboard.writeText(sql)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }
  return (
    <div style={{ position: 'relative' }}>
      <pre style={{
        background: 'var(--bg)', border: '1px solid var(--border)',
        borderRadius: 8, padding: '16px 20px', fontFamily: 'var(--font-mono)',
        fontSize: 12, color: '#c5e8ff', lineHeight: 1.7, overflowX: 'auto',
        whiteSpace: 'pre-wrap', wordBreak: 'break-all',
      }}>
        <code>{sql}</code>
      </pre>
      <button onClick={copy} style={{
        position: 'absolute', top: 10, right: 10,
        background: copied ? 'var(--accent-green)22' : 'var(--surface-2)',
        border: `1px solid ${copied ? 'var(--accent-green)' : 'var(--border)'}`,
        color: copied ? 'var(--accent-green)' : 'var(--text-muted)',
        borderRadius: 4, padding: '4px 10px', fontFamily: 'var(--font-mono)',
        fontSize: 10, cursor: 'pointer', transition: 'all 0.2s',
      }}>
        {copied ? '✓ COPIED' : 'COPY'}
      </button>
    </div>
  )
}

// ─── Main App ─────────────────────────────────────────────────────────────────
export default function App() {
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<QueryResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [tab, setTab] = useState<Tab>('query')
  const [auditLog, setAuditLog] = useState<AuditEntry[]>([])
  const [loadingAudit, setLoadingAudit] = useState(false)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
      textareaRef.current.style.height = textareaRef.current.scrollHeight + 'px'
    }
  }, [query])

  const submit = async () => {
    if (!query.trim() || loading) return
    setLoading(true)
    setError(null)
    setResult(null)
    try {
      const res = await axios.post('/api/query', { query })
      setResult(res.data)
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Request failed'
      const violations = err.response?.data?.violations
      setError(violations ? `${msg}\n• ${violations.join('\n• ')}` : msg)
    } finally {
      setLoading(false)
    }
  }

  const fetchAudit = async () => {
    setLoadingAudit(true)
    try {
      const res = await axios.get('/api/audit')
      setAuditLog(res.data)
    } catch {
      setAuditLog([])
    } finally {
      setLoadingAudit(false)
    }
  }

  const handleTabChange = (t: Tab) => {
    setTab(t)
    if (t === 'audit') fetchAudit()
  }

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit()
  }

  const statusColor = (s: string) =>
    s === 'SUCCESS' ? 'var(--accent-green)' : s === 'BLOCKED' ? 'var(--accent-amber)' : 'var(--accent-red)'

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      {/* Grid lines background */}
      <div style={{
        position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 0,
        backgroundImage: 'linear-gradient(var(--border) 1px, transparent 1px), linear-gradient(90deg, var(--border) 1px, transparent 1px)',
        backgroundSize: '60px 60px', opacity: 0.3,
      }} />

      <div style={{ position: 'relative', zIndex: 1, maxWidth: 960, margin: '0 auto', padding: '0 24px 80px' }}>

        {/* Header */}
        <header style={{ padding: '40px 0 32px', borderBottom: '1px solid var(--border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 6 }}>
                <div style={{
                  width: 36, height: 36, borderRadius: 8,
                  background: 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  boxShadow: '0 0 20px rgba(0,229,255,0.4)',
                }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#0a0a0f" strokeWidth="2.5">
                    <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" />
                  </svg>
                </div>
                <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 22, fontWeight: 800, letterSpacing: '-0.02em', color: 'var(--text)' }}>
                  AI Data Assistant
                </h1>
              </div>
              <p style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)', letterSpacing: '0.1em' }}>
                NATURAL LANGUAGE → SQL → RESULTS
              </p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{
                padding: '6px 12px', background: 'rgba(0,255,136,0.08)',
                border: '1px solid rgba(0,255,136,0.25)', borderRadius: 4,
                fontFamily: 'var(--font-mono)', fontSize: 10,
                color: 'var(--accent-green)', letterSpacing: '0.1em',
                display: 'flex', alignItems: 'center', gap: 6,
              }}>
                <div style={{ width: 5, height: 5, borderRadius: '50%', background: 'var(--accent-green)', animation: 'pulse-glow 2s infinite' }} />
                HEX-ANALYTICA ACTIVE
              </div>
            </div>
          </div>
        </header>

        {/* Tabs */}
        <div style={{ display: 'flex', gap: 2, marginTop: 28, marginBottom: 28, borderBottom: '1px solid var(--border)' }}>
          {(['query', 'audit'] as Tab[]).map(t => (
            <button key={t} onClick={() => handleTabChange(t)} style={{
              padding: '10px 20px', background: 'none', border: 'none',
              fontFamily: 'var(--font-display)', fontSize: 13, fontWeight: 600,
              color: tab === t ? 'var(--accent)' : 'var(--text-muted)',
              cursor: 'pointer', textTransform: 'uppercase', letterSpacing: '0.08em',
              borderBottom: tab === t ? '2px solid var(--accent)' : '2px solid transparent',
              transition: 'all 0.2s', marginBottom: -1,
            }}>
              {t === 'query' ? '⚡ Query' : '📋 Audit Log'}
            </button>
          ))}
        </div>

        {/* ── QUERY TAB ── */}
        {tab === 'query' && (
          <div style={{ animation: 'fade-up 0.3s ease' }}>
            {/* Input */}
            <div style={{
              background: 'var(--surface)', border: '1px solid var(--border)',
              borderRadius: 12, overflow: 'hidden',
              boxShadow: loading ? '0 0 30px rgba(0,229,255,0.15)' : 'none',
              transition: 'box-shadow 0.3s',
            }}>
              <div style={{ padding: '16px 20px 0', display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--accent)', letterSpacing: '0.1em' }}>NLQ INPUT</span>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--text-dim)' }}>⌘↵ to run</span>
              </div>
              <textarea
                ref={textareaRef}
                value={query}
                onChange={e => setQuery(e.target.value)}
                onKeyDown={handleKey}
                placeholder="Ask anything about your data... e.g. &quot;Total revenue from Riyadh users in 2025&quot;"
                rows={2}
                style={{
                  width: '100%', background: 'none', border: 'none', outline: 'none',
                  color: 'var(--text)', fontFamily: 'var(--font-display)', fontSize: 16,
                  fontWeight: 500, padding: '12px 20px 16px', resize: 'none',
                  lineHeight: 1.5, caretColor: 'var(--accent)',
                }}
              />
              <div style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                padding: '12px 20px', borderTop: '1px solid var(--border)',
                background: 'var(--surface-2)',
              }}>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--text-dim)' }}>
                  {query.length}/500
                </span>
                <button onClick={submit} disabled={!query.trim() || loading} style={{
                  background: loading ? 'var(--accent-dim)' : 'var(--accent)',
                  color: loading ? 'var(--accent)' : '#0a0a0f',
                  border: loading ? '1px solid var(--accent)' : 'none',
                  borderRadius: 6, padding: '8px 24px',
                  fontFamily: 'var(--font-display)', fontSize: 13, fontWeight: 700,
                  cursor: query.trim() && !loading ? 'pointer' : 'not-allowed',
                  letterSpacing: '0.06em', display: 'flex', alignItems: 'center', gap: 8,
                  transition: 'all 0.2s',
                }}>
                  {loading ? (
                    <>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                        style={{ animation: 'spin-slow 1s linear infinite' }}>
                        <path d="M21 12a9 9 0 11-6.219-8.56" />
                      </svg>
                      PROCESSING
                    </>
                  ) : 'RUN QUERY →'}
                </button>
              </div>
            </div>

            {/* Suggestions */}
            <div style={{ marginTop: 16 }}>
              <p style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--text-dim)', letterSpacing: '0.1em', marginBottom: 10 }}>
                EXAMPLE QUERIES
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {SUGGESTIONS.map(s => (
                  <button key={s} onClick={() => setQuery(s)} style={{
                    background: 'var(--surface)', border: '1px solid var(--border)',
                    borderRadius: 6, padding: '6px 12px',
                    fontFamily: 'var(--font-display)', fontSize: 12, color: 'var(--text-muted)',
                    cursor: 'pointer', transition: 'all 0.15s',
                  }}
                    onMouseEnter={e => {
                      e.currentTarget.style.borderColor = 'var(--accent)'
                      e.currentTarget.style.color = 'var(--accent)'
                    }}
                    onMouseLeave={e => {
                      e.currentTarget.style.borderColor = 'var(--border)'
                      e.currentTarget.style.color = 'var(--text-muted)'
                    }}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            {/* Error */}
            {error && (
              <div style={{
                marginTop: 24, background: 'rgba(255,68,68,0.08)',
                border: '1px solid rgba(255,68,68,0.3)', borderRadius: 10,
                padding: 20, animation: 'fade-up 0.3s ease',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                  <span style={{ color: 'var(--accent-red)', fontSize: 13, fontWeight: 700 }}>🛡 HEX-ANALYTICA BLOCKED</span>
                </div>
                <pre style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--accent-red)', whiteSpace: 'pre-wrap' }}>{error}</pre>
              </div>
            )}

            {/* Results */}
            {result && (
              <div style={{ marginTop: 28, animation: 'fade-up 0.4s ease' }}>
                {/* Meta row */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginBottom: 20, alignItems: 'center' }}>
                  <ConfidenceBadge score={result.confidence} />
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)' }}>
                    <span style={{ color: 'var(--accent-green)' }}>{result.rows_returned}</span> rows
                    · <span style={{ color: 'var(--accent-green)' }}>{result.execution_time_ms}ms</span>
                  </div>
                  <div style={{
                    fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--text-dim)',
                    marginLeft: 'auto', wordBreak: 'break-all',
                  }} title="Query Fingerprint (SHA-256)">
                    🔑 {result.query_fingerprint.slice(0, 16)}…
                  </div>
                </div>

                {/* Explanation */}
                <div style={{
                  background: 'var(--surface)', border: '1px solid var(--border)',
                  borderRadius: 10, padding: '16px 20px', marginBottom: 16,
                  borderLeft: '3px solid var(--accent)',
                }}>
                  <p style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--accent)', letterSpacing: '0.1em', marginBottom: 6 }}>EXPLANATION</p>
                  <p style={{ fontSize: 14, lineHeight: 1.6, color: 'var(--text)' }}>{result.explanation}</p>
                </div>

                {/* SQL */}
                <div style={{ marginBottom: 16 }}>
                  <p style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--text-muted)', letterSpacing: '0.1em', marginBottom: 8 }}>GENERATED SQL</p>
                  <SQLBlock sql={result.sql} />
                </div>

                {/* Fingerprint */}
                <div style={{
                  background: 'var(--surface)', border: '1px solid var(--border)',
                  borderRadius: 8, padding: '12px 16px', marginBottom: 16,
                  display: 'flex', alignItems: 'center', gap: 12,
                }}>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--text-dim)', whiteSpace: 'nowrap' }}>QUERY FINGERPRINT</span>
                  <code style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)', wordBreak: 'break-all' }}>
                    {result.query_fingerprint}
                  </code>
                </div>

                {/* Table */}
                <div style={{ marginBottom: 8 }}>
                  <p style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--text-muted)', letterSpacing: '0.1em', marginBottom: 8 }}>RESULTS</p>
                  <div style={{
                    background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, overflow: 'hidden',
                  }}>
                    <ResultsTable data={result.results} />
                  </div>
                </div>

                {/* Security badge */}
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12 }}>
                  <div style={{
                    fontFamily: 'var(--font-mono)', fontSize: 10,
                    color: 'var(--accent-green)', letterSpacing: '0.08em',
                    display: 'flex', alignItems: 'center', gap: 6,
                  }}>
                    <span>✓</span>
                    <span>Validated by {result.security_check.component}</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── AUDIT TAB ── */}
        {tab === 'audit' && (
          <div style={{ animation: 'fade-up 0.3s ease' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
              <p style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)' }}>
                {auditLog.length} entries logged
              </p>
              <button onClick={fetchAudit} style={{
                background: 'var(--surface-2)', border: '1px solid var(--border)',
                borderRadius: 6, padding: '6px 14px', color: 'var(--text-muted)',
                fontFamily: 'var(--font-mono)', fontSize: 11, cursor: 'pointer',
              }}>↻ REFRESH</button>
            </div>

            {loadingAudit ? (
              <div style={{ textAlign: 'center', padding: 60, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', fontSize: 13 }}>
                Loading audit log…
              </div>
            ) : auditLog.length === 0 ? (
              <div style={{
                textAlign: 'center', padding: 60,
                background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10,
                color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', fontSize: 13,
              }}>
                No audit entries yet. Run a query to get started.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {auditLog.map(entry => (
                  <div key={entry.id} style={{
                    background: 'var(--surface)', border: '1px solid var(--border)',
                    borderRadius: 10, padding: '14px 18px',
                    borderLeft: `3px solid ${statusColor(entry.status)}`,
                    transition: 'border-color 0.2s',
                  }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <p style={{ fontSize: 14, fontWeight: 600, marginBottom: 4, color: 'var(--text)' }}>
                          {entry.naturalQuery}
                        </p>
                        <code style={{
                          fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)',
                          display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                        }}>{entry.generatedSql}</code>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4, flexShrink: 0 }}>
                        <span style={{
                          fontFamily: 'var(--font-mono)', fontSize: 10, fontWeight: 700,
                          color: statusColor(entry.status), letterSpacing: '0.1em',
                        }}>{entry.status}</span>
                        <ConfidenceBadge score={entry.confidence} />
                      </div>
                    </div>
                    <div style={{
                      display: 'flex', gap: 16, marginTop: 10,
                      fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--text-dim)',
                    }}>
                      <span>{entry.rowsReturned} rows</span>
                      <span>{entry.executionTimeMs}ms</span>
                      <span>{new Date(entry.createdAt).toLocaleString()}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
