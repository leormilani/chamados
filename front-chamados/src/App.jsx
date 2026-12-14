import { useEffect, useState } from "react";
import { api } from "./services/api";
import "./App.css";

export default function App() {
  const [token, setToken] = useState(() => localStorage.getItem("token") || "");
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem("user");
    return saved ? JSON.parse(saved) : null;
  });

  // Estados de Login / Cadastro
  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [authForm, setAuthForm] = useState({ name: "", email: "", password: "" });
  const [authError, setAuthError] = useState("");
  const [authLoading, setAuthLoading] = useState(false);

  // Estados dos Chamados
  const [tickets, setTickets] = useState([]);
  const [loadingTickets, setLoadingTickets] = useState(false);
  const [ticketError, setTicketError] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterPriority, setFilterPriority] = useState("");

  // Novo Chamado
  const [newTicket, setNewTicket] = useState({
    title: "",
    description: "",
    priority: "MEDIA",
  });

  // Comentários por chamado: { [ticketId]: "texto" }
  const [commentInputs, setCommentInputs] = useState({});

  async function loadTickets() {
    if (!token) return;
    setLoadingTickets(true);
    setTicketError("");
    try {
      const data = await api.getTickets(token, {
        status: filterStatus,
        priority: filterPriority,
      });
      setTickets(data.tickets || []);
    } catch (err) {
      setTicketError(err.message);
      if (err.message.toLowerCase().includes("token")) {
        handleLogout();
      }
    } finally {
      setLoadingTickets(false);
    }
  }

  useEffect(() => {
    loadTickets();
  }, [token, filterStatus, filterPriority]);

  async function handleAuthSubmit(e) {
    e.preventDefault();
    setAuthError("");
    setAuthLoading(true);
    try {
      if (isRegisterMode) {
        await api.register({
          name: authForm.name,
          email: authForm.email,
          password: authForm.password,
        });
      }
      const loginData = await api.login({
        email: authForm.email,
        password: authForm.password,
      });
      localStorage.setItem("token", loginData.token);
      localStorage.setItem("user", JSON.stringify(loginData.user));
      setToken(loginData.token);
      setUser(loginData.user);
      setAuthForm({ name: "", email: "", password: "" });
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setAuthLoading(false);
    }
  }

  function handleLogout() {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setToken("");
    setUser(null);
    setTickets([]);
  }

  async function handleCreateTicket(e) {
    e.preventDefault();
    setTicketError("");
    try {
      await api.createTicket(token, newTicket);
      setNewTicket({ title: "", description: "", priority: "MEDIA" });
      await loadTickets();
    } catch (err) {
      setTicketError(err.message);
    }
  }

  async function handleStatusChange(ticketId, status) {
    try {
      await api.updateTicket(token, ticketId, { status });
      await loadTickets();
    } catch (err) {
      setTicketError(err.message);
    }
  }

  async function handleDeleteTicket(ticketId) {
    try {
      await api.deleteTicket(token, ticketId);
      await loadTickets();
    } catch (err) {
      setTicketError(err.message);
    }
  }

  async function handleAddComment(e, ticketId) {
    e.preventDefault();
    const content = (commentInputs[ticketId] || "").trim();
    if (!content) return;

    try {
      await api.addComment(token, ticketId, content);
      setCommentInputs((prev) => ({ ...prev, [ticketId]: "" }));
      await loadTickets();
    } catch (err) {
      setTicketError(err.message);
    }
  }

  async function handleDeleteComment(ticketId, commentId) {
    try {
      await api.deleteComment(token, ticketId, commentId);
      await loadTickets();
    } catch (err) {
      setTicketError(err.message);
    }
  }

  if (!token) {
    return (
      <div className="auth-container">
        <div className="card auth-card">
          <h1>Sistema de Chamados</h1>
          <p className="subtitle">
            {isRegisterMode ? "Crie sua conta para abrir chamados" : "Entre com seu e-mail e senha"}
          </p>

          {authError && <div className="alert error">{authError}</div>}

          <form onSubmit={handleAuthSubmit} className="form-stack">
            {isRegisterMode && (
              <input
                type="text"
                placeholder="Seu nome"
                value={authForm.name}
                onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })}
                required
              />
            )}
            <input
              type="email"
              placeholder="E-mail"
              value={authForm.email}
              onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
              required
            />
            <input
              type="password"
              placeholder="Senha"
              value={authForm.password}
              onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
              required
            />
            <button type="submit" disabled={authLoading}>
              {authLoading ? "Aguarde..." : isRegisterMode ? "Cadastrar e Entrar" : "Entrar"}
            </button>
          </form>

          <button
            type="button"
            className="link-btn"
            onClick={() => {
              setIsRegisterMode(!isRegisterMode);
              setAuthError("");
            }}
          >
            {isRegisterMode ? "Já tenho conta? Fazer login" : "Não tem conta? Cadastre-se"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="app-container">
      <header className="topbar">
        <div>
          <h1>Central de Chamados</h1>
          <span>
            Olá, <strong>{user?.name}</strong> ({user?.role})
          </span>
        </div>
        <button onClick={handleLogout} className="btn-secondary">
          Sair
        </button>
      </header>

      {ticketError && <div className="alert error">{ticketError}</div>}

      <section className="card">
        <h2>Novo Chamado</h2>
        <form onSubmit={handleCreateTicket} className="new-ticket-form">
          <input
            type="text"
            placeholder="Título do problema"
            value={newTicket.title}
            onChange={(e) => setNewTicket({ ...newTicket, title: e.target.value })}
            required
          />
          <select
            value={newTicket.priority}
            onChange={(e) => setNewTicket({ ...newTicket, priority: e.target.value })}
          >
            <option value="BAIXA">Prioridade: Baixa</option>
            <option value="MEDIA">Prioridade: Média</option>
            <option value="ALTA">Prioridade: Alta</option>
          </select>
          <textarea
            rows="2"
            placeholder="Descreva os detalhes..."
            value={newTicket.description}
            onChange={(e) => setNewTicket({ ...newTicket, description: e.target.value })}
            required
          />
          <button type="submit">Abrir Chamado</button>
        </form>
      </section>

      <section className="filters-bar card">
        <strong>Filtros:</strong>
        <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
          <option value="">Todos os Status</option>
          <option value="ABERTO">ABERTO</option>
          <option value="EM_ANDAMENTO">EM_ANDAMENTO</option>
          <option value="FECHADO">FECHADO</option>
        </select>

        <select value={filterPriority} onChange={(e) => setFilterPriority(e.target.value)}>
          <option value="">Todas as Prioridades</option>
          <option value="BAIXA">BAIXA</option>
          <option value="MEDIA">MEDIA</option>
          <option value="ALTA">ALTA</option>
        </select>

        {(filterStatus || filterPriority) && (
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              setFilterStatus("");
              setFilterPriority("");
            }}
          >
            Limpar Filtros
          </button>
        )}
      </section>

      <section className="tickets-list">
        {loadingTickets ? (
          <p>Carregando chamados...</p>
        ) : tickets.length === 0 ? (
          <div className="card">Nenhum chamado encontrado.</div>
        ) : (
          tickets.map((ticket) => (
            <article key={ticket.id} className="card ticket-card">
              <div className="ticket-header">
                <div>
                  <span className={`badge priority-${ticket.priority.toLowerCase()}`}>
                    {ticket.priority}
                  </span>
                  <span className={`badge status-${ticket.status.toLowerCase()}`}>
                    {ticket.status}
                  </span>
                  <h3>
                    #{ticket.id} — {ticket.title}
                  </h3>
                </div>

                <div className="ticket-actions">
                  <select
                    value={ticket.status}
                    onChange={(e) => handleStatusChange(ticket.id, e.target.value)}
                  >
                    <option value="ABERTO">ABERTO</option>
                    <option value="EM_ANDAMENTO">EM_ANDAMENTO</option>
                    <option value="FECHADO">FECHADO</option>
                  </select>
                  <button
                    type="button"
                    className="btn-danger"
                    onClick={() => handleDeleteTicket(ticket.id)}
                  >
                    Excluir
                  </button>
                </div>
              </div>

              <p className="ticket-desc">{ticket.description}</p>
              <small className="meta">
                Criado por {ticket.user?.name || "Usuário"} em{" "}
                {new Date(ticket.createdAt).toLocaleString("pt-BR")}
              </small>

              <div className="comments-box">
                <h4>Comentários ({ticket.comments?.length || 0})</h4>

                {ticket.comments?.map((c) => {
                  const canDeleteComment = user?.role === "ADMIN" || c.user?.id === user?.id;
                  return (
                    <div key={c.id} className="comment-item">
                      <div>
                        <strong>{c.user?.name || "Usuário"}:</strong> {c.content}
                      </div>
                      {canDeleteComment && (
                        <button
                          type="button"
                          className="btn-link-danger"
                          onClick={() => handleDeleteComment(ticket.id, c.id)}
                        >
                          Remover
                        </button>
                      )}
                    </div>
                  );
                })}

                <form
                  onSubmit={(e) => handleAddComment(e, ticket.id)}
                  className="comment-form"
                >
                  <input
                    type="text"
                    placeholder="Escreva um comentário..."
                    value={commentInputs[ticket.id] || ""}
                    onChange={(e) =>
                      setCommentInputs((prev) => ({
                        ...prev,
                        [ticket.id]: e.target.value,
                      }))
                    }
                  />
                  <button type="submit">Comentar</button>
                </form>
              </div>
            </article>
          ))
        )}
      </section>
    </div>
  );
}