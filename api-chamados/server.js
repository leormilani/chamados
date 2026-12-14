require("dotenv").config();
const express = require("express");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { Pool } = require("pg");
const { PrismaPg } = require("@prisma/adapter-pg");
const { PrismaClient } = require("@prisma/client");

const app = express();

const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET;
const DATABASE_URL = process.env.DATABASE_URL;

if (!JWT_SECRET || !DATABASE_URL) {
  console.error("Erro: JWT_SECRET ou DATABASE_URL não definidos no arquivo .env");
  process.exit(1);
}

const pool = new Pool({ connectionString: DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

const ALLOWED_STATUSES = ["ABERTO", "EM_ANDAMENTO", "FECHADO"];
const ALLOWED_PRIORITIES = ["BAIXA", "MEDIA", "ALTA"];

app.use(cors());
app.use(express.json());

// Middleware de autenticação JWT
function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Token não fornecido" });
  }

  const token = authHeader.split(" ")[1];

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = {
      id: payload.userId,
      role: payload.role,
    };
    return next();
  } catch {
    return res.status(401).json({ error: "Token inválido ou expirado" });
  }
}

function parsePositiveInt(value) {
  const num = Number(value);
  return Number.isInteger(num) && num > 0 ? num : null;
}

// Rota de saúde / teste
app.get("/", (_req, res) => {
  res.json({ status: "ok", service: "api-chamados" });
});

// Cadastro de usuário
app.post("/auth/register", async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ error: "name, email e password são obrigatórios" });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const existingUser = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (existingUser) {
      return res.status(409).json({ error: "E-mail já cadastrado" });
    }

    const hashedPassword = await bcrypt.hash(String(password), 10);

    const user = await prisma.user.create({
      data: {
        name: String(name).trim(),
        email: normalizedEmail,
        password: hashedPassword,
        role: "USER",
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
      },
    });

    return res.status(201).json({ user });
  } catch (err) {
    console.error("Erro em /auth/register:", err);
    return res.status(500).json({ error: "Erro interno ao cadastrar usuário" });
  }
});

// Login com JWT
app.post("/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: "email e password são obrigatórios" });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (!user) {
      return res.status(401).json({ error: "Credenciais inválidas" });
    }

    const isPasswordValid = await bcrypt.compare(String(password), user.password);
    if (!isPasswordValid) {
      return res.status(401).json({ error: "Credenciais inválidas" });
    }

    const token = jwt.sign(
      { userId: user.id, role: user.role },
      JWT_SECRET,
      { expiresIn: "7d" }
    );

    return res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (err) {
    console.error("Erro em /auth/login:", err);
    return res.status(500).json({ error: "Erro interno ao realizar login" });
  }
});

// Listar chamados com filtros opcionais ?status= e ?priority=
app.get("/tickets", authMiddleware, async (req, res) => {
  try {
    const whereClause = req.user.role === "ADMIN" ? {} : { userId: req.user.id };

    if (req.query.status !== undefined && String(req.query.status).trim() !== "") {
      const normalizedStatus = String(req.query.status).trim().toUpperCase();
      if (!ALLOWED_STATUSES.includes(normalizedStatus)) {
        return res.status(400).json({
          error: `status inválido. Use: ${ALLOWED_STATUSES.join(", ")}`,
        });
      }
      whereClause.status = normalizedStatus;
    }

    if (req.query.priority !== undefined && String(req.query.priority).trim() !== "") {
      const normalizedPriority = String(req.query.priority).trim().toUpperCase();
      if (!ALLOWED_PRIORITIES.includes(normalizedPriority)) {
        return res.status(400).json({
          error: `priority inválida. Use: ${ALLOWED_PRIORITIES.join(", ")}`,
        });
      }
      whereClause.priority = normalizedPriority;
    }

    const tickets = await prisma.ticket.findMany({
      where: whereClause,
      orderBy: { createdAt: "desc" },
      include: {
        user: {
          select: { id: true, name: true, email: true },
        },
        comments: {
          orderBy: { createdAt: "asc" },
          include: {
            user: {
              select: { id: true, name: true, role: true },
            },
          },
        },
      },
    });

    return res.json({ tickets });
  } catch (err) {
    console.error("Erro em GET /tickets:", err);
    return res.status(500).json({ error: "Erro ao buscar chamados" });
  }
});

// Consultar um chamado específico por ID
app.get("/tickets/:id", authMiddleware, async (req, res) => {
  try {
    const ticketId = parsePositiveInt(req.params.id);
    if (!ticketId) {
      return res.status(400).json({ error: "ID de chamado inválido" });
    }

    const ticket = await prisma.ticket.findUnique({
      where: { id: ticketId },
      include: {
        user: {
          select: { id: true, name: true, email: true },
        },
        comments: {
          orderBy: { createdAt: "asc" },
          include: {
            user: {
              select: { id: true, name: true, role: true },
            },
          },
        },
      },
    });

    if (!ticket) {
      return res.status(404).json({ error: "Chamado não encontrado" });
    }

    if (req.user.role !== "ADMIN" && ticket.userId !== req.user.id) {
      return res.status(403).json({ error: "Sem permissão para acessar este chamado" });
    }

    return res.json({ ticket });
  } catch (err) {
    console.error("Erro em GET /tickets/:id:", err);
    return res.status(500).json({ error: "Erro ao consultar chamado" });
  }
});

// Criar chamado
app.post("/tickets", authMiddleware, async (req, res) => {
  try {
    const { title, description, priority } = req.body;

    if (!title || !description) {
      return res.status(400).json({ error: "title e description são obrigatórios" });
    }

    const normalizedPriority = priority ? String(priority).trim().toUpperCase() : "MEDIA";
    if (!ALLOWED_PRIORITIES.includes(normalizedPriority)) {
      return res.status(400).json({
        error: `priority inválida. Use: ${ALLOWED_PRIORITIES.join(", ")}`,
      });
    }

    const ticket = await prisma.ticket.create({
      data: {
        title: String(title).trim(),
        description: String(description).trim(),
        priority: normalizedPriority,
        status: "ABERTO",
        userId: req.user.id,
      },
    });

    return res.status(201).json({ ticket });
  } catch (err) {
    console.error("Erro em POST /tickets:", err);
    return res.status(500).json({ error: "Erro ao criar chamado" });
  }
});

// Atualizar chamado (status, priority, title, description)
app.patch("/tickets/:id", authMiddleware, async (req, res) => {
  try {
    const ticketId = parsePositiveInt(req.params.id);
    if (!ticketId) {
      return res.status(400).json({ error: "ID de chamado inválido" });
    }

    const existingTicket = await prisma.ticket.findUnique({ where: { id: ticketId } });
    if (!existingTicket) {
      return res.status(404).json({ error: "Chamado não encontrado" });
    }

    if (req.user.role !== "ADMIN" && existingTicket.userId !== req.user.id) {
      return res.status(403).json({ error: "Sem permissão para atualizar este chamado" });
    }

    const { status, priority, title, description } = req.body;
    const dataToUpdate = {};

    if (status !== undefined) {
      const normalizedStatus = String(status).trim().toUpperCase();
      if (!ALLOWED_STATUSES.includes(normalizedStatus)) {
        return res.status(400).json({
          error: `status inválido. Use: ${ALLOWED_STATUSES.join(", ")}`,
        });
      }
      dataToUpdate.status = normalizedStatus;
    }

    if (priority !== undefined) {
      const normalizedPriority = String(priority).trim().toUpperCase();
      if (!ALLOWED_PRIORITIES.includes(normalizedPriority)) {
        return res.status(400).json({
          error: `priority inválida. Use: ${ALLOWED_PRIORITIES.join(", ")}`,
        });
      }
      dataToUpdate.priority = normalizedPriority;
    }

    if (title !== undefined) {
      if (!String(title).trim()) {
        return res.status(400).json({ error: "title não pode ser vazio" });
      }
      dataToUpdate.title = String(title).trim();
    }

    if (description !== undefined) {
      if (!String(description).trim()) {
        return res.status(400).json({ error: "description não pode ser vazia" });
      }
      dataToUpdate.description = String(description).trim();
    }

    if (Object.keys(dataToUpdate).length === 0) {
      return res.status(400).json({ error: "Nenhum campo válido enviado para atualização" });
    }

    const updatedTicket = await prisma.ticket.update({
      where: { id: ticketId },
      data: dataToUpdate,
    });

    return res.json({ ticket: updatedTicket });
  } catch (err) {
    console.error("Erro em PATCH /tickets/:id:", err);
    return res.status(500).json({ error: "Erro ao atualizar chamado" });
  }
});

// Excluir chamado e comentários vinculados
app.delete("/tickets/:id", authMiddleware, async (req, res) => {
  try {
    const ticketId = parsePositiveInt(req.params.id);
    if (!ticketId) {
      return res.status(400).json({ error: "ID de chamado inválido" });
    }

    const existingTicket = await prisma.ticket.findUnique({ where: { id: ticketId } });
    if (!existingTicket) {
      return res.status(404).json({ error: "Chamado não encontrado" });
    }

    if (req.user.role !== "ADMIN" && existingTicket.userId !== req.user.id) {
      return res.status(403).json({ error: "Sem permissão para excluir este chamado" });
    }

    await prisma.$transaction([
      prisma.comment.deleteMany({ where: { ticketId } }),
      prisma.ticket.delete({ where: { id: ticketId } }),
    ]);

    return res.json({ message: "Chamado excluído com sucesso", id: ticketId });
  } catch (err) {
    console.error("Erro em DELETE /tickets/:id:", err);
    return res.status(500).json({ error: "Erro ao excluir chamado" });
  }
});

// Listar comentários de um chamado
app.get("/tickets/:id/comments", authMiddleware, async (req, res) => {
  try {
    const ticketId = parsePositiveInt(req.params.id);
    if (!ticketId) {
      return res.status(400).json({ error: "ID de chamado inválido" });
    }

    const ticket = await prisma.ticket.findUnique({ where: { id: ticketId } });
    if (!ticket) {
      return res.status(404).json({ error: "Chamado não encontrado" });
    }

    if (req.user.role !== "ADMIN" && ticket.userId !== req.user.id) {
      return res.status(403).json({ error: "Sem permissão para ver comentários deste chamado" });
    }

    const comments = await prisma.comment.findMany({
      where: { ticketId },
      orderBy: { createdAt: "asc" },
      include: {
        user: {
          select: { id: true, name: true, role: true },
        },
      },
    });

    return res.json({ comments });
  } catch (err) {
    console.error("Erro em GET /tickets/:id/comments:", err);
    return res.status(500).json({ error: "Erro ao listar comentários" });
  }
});

// Adicionar comentário a um chamado
app.post("/tickets/:id/comments", authMiddleware, async (req, res) => {
  try {
    const ticketId = parsePositiveInt(req.params.id);
    const { content } = req.body;

    if (!ticketId) {
      return res.status(400).json({ error: "ID de chamado inválido" });
    }

    if (!content || !String(content).trim()) {
      return res.status(400).json({ error: "content é obrigatório" });
    }

    const ticket = await prisma.ticket.findUnique({ where: { id: ticketId } });
    if (!ticket) {
      return res.status(404).json({ error: "Chamado não encontrado" });
    }

    if (req.user.role !== "ADMIN" && ticket.userId !== req.user.id) {
      return res.status(403).json({ error: "Sem permissão para comentar neste chamado" });
    }

    const comment = await prisma.comment.create({
      data: {
        content: String(content).trim(),
        ticketId,
        userId: req.user.id,
      },
    });

    return res.status(201).json({ comment });
  } catch (err) {
    console.error("Erro em POST /tickets/:id/comments:", err);
    return res.status(500).json({ error: "Erro ao adicionar comentário" });
  }
});

// Remover um comentário específico de um chamado (autor do comentário ou ADMIN)
app.delete("/tickets/:id/comments/:commentId", authMiddleware, async (req, res) => {
  try {
    const ticketId = parsePositiveInt(req.params.id);
    const commentId = parsePositiveInt(req.params.commentId);

    if (!ticketId || !commentId) {
      return res.status(400).json({ error: "ID de chamado ou comentário inválido" });
    }

    const comment = await prisma.comment.findUnique({ where: { id: commentId } });
    if (!comment || comment.ticketId !== ticketId) {
      return res.status(404).json({ error: "Comentário não encontrado para este chamado" });
    }

    if (req.user.role !== "ADMIN" && comment.userId !== req.user.id) {
      return res.status(403).json({ error: "Sem permissão para excluir este comentário" });
    }

    await prisma.comment.delete({ where: { id: commentId } });

    return res.json({ message: "Comentário excluído com sucesso", id: commentId });
  } catch (err) {
    console.error("Erro em DELETE /tickets/:id/comments/:commentId:", err);
    return res.status(500).json({ error: "Erro ao excluir comentário" });
  }
});

app.listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`);
});