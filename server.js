const express = require('express');
const prisma = require('./src/prisma');

const app = express();
app.use(express.json());

// --------------------
// ROTA DE SAÚDE
// --------------------
app.get('/health', (req, res) => {
  return res.json({ status: 'ok' });
});

// --------------------
// USUÁRIOS
// --------------------
// Criar usuário
app.post('/users', async (req, res) => {
  const { name, email } = req.body;

  if (!name || !email) {
    return res.status(400).json({ error: 'name e email são obrigatórios' });
  }

  try {
    const user = await prisma.user.create({ data: { name, email } });
    return res.status(201).json(user);
  } catch (error) {
    if (error.code === 'P2002') {
      return res.status(409).json({ error: 'email já cadastrado' });
    }

    console.error(error);
    return res.status(500).json({ error: 'erro interno' });
  }
});

// --------------------
// AGENDAMENTOS
// --------------------

// Listar todos os agendamentos (ADMIN)
app.get('/appointments/all', async (req, res) => {
  const { role } = req.query;

  if (role !== 'ADMIN') {
    return res.status(403).json({ error: 'Acesso negado' });
  }

  try {
    const appointments = await prisma.appointment.findMany({
      orderBy: { date: 'asc' }
    });
    return res.json(appointments);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: 'erro interno' });
  }
});

// Ver logs do sistema (ADMIN)
app.get('/logs', async (req, res) => {
  const { role } = req.query;

  if (role !== 'ADMIN') {
    return res.status(403).json({ error: 'Acesso negado' });
  }

  try {
    const logs = await prisma.log.findMany({
      orderBy: { createdAt: 'desc' }
    });
    return res.json(logs);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: 'erro interno' });
  }
});

// Criar agendamento
app.post('/appointments', async (req, res) => {
  const { date, userId } = req.body;

  if (!date || !userId) {
    return res.status(400).json({ error: 'date e userId são obrigatórios' });
  }

  const appointmentDate = new Date(date);
  if (isNaN(appointmentDate.getTime())) {
    return res.status(400).json({ error: 'Data inválida' });
  }

  if (appointmentDate < new Date()) {
    return res.status(400).json({ error: 'não é possível agendar no passado' });
  }

  try {
    const user = await prisma.user.findUnique({ where: { id: Number(userId) } });
    if (!user) {
      return res.status(404).json({ error: 'usuário não encontrado' });
    }

    const appointment = await prisma.appointment.create({
      data: {
        date: appointmentDate,
        userId: Number(userId),
        status: 'SCHEDULED',
        duration: 60
      }
    });

    await prisma.log.create({
      data: {
        message: `Agendamento criado: ID ${appointment.id} para User ${userId} em ${appointmentDate.toISOString()}`
      }
    });

    return res.status(201).json(appointment);
  } catch (error) {
    if (error.code === 'P2002') {
      return res.status(409).json({ error: 'horário já agendado' });
    }

    console.error(error);
    return res.status(500).json({ error: 'erro interno' });
  }
});

// Listar agendamentos de um usuário
app.get('/appointments', async (req, res) => {
  const { userId } = req.query;

  if (!userId) return res.status(400).json({ error: 'userId é obrigatório' });

  try {
    const appointments = await prisma.appointment.findMany({
      where: { userId: Number(userId) },
      orderBy: { date: 'asc' }
    });

    return res.json(appointments);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: 'erro interno' });
  }
});

// Cancelar agendamento
app.patch('/appointments/:id/cancel', async (req, res) => {
  const { id } = req.params;
  const { userId, role } = req.body;

  if (!userId && role !== 'ADMIN') {
    return res.status(400).json({ error: 'userId ou role ADMIN obrigatório' });
  }

  try {
    const appointment = await prisma.appointment.findUnique({
      where: { id: Number(id) }
    });

    if (!appointment) {
      return res.status(404).json({ error: 'agendamento não encontrado' });
    }

    if (role !== 'ADMIN' && appointment.userId !== Number(userId)) {
      return res.status(403).json({ error: 'permissão negada' });
    }

    const updatedAppointment = await prisma.appointment.update({
      where: { id: Number(id) },
      data: { status: 'CANCELED' }
    });

    await prisma.log.create({
      data: {
        message: `Agendamento cancelado: ID ${id} por ${role === 'ADMIN' ? 'ADMIN' : 'User ' + userId}`
      }
    });

    return res.json(updatedAppointment);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: 'erro interno' });
  }
});

// Marcar agendamento como realizado
app.patch('/appointments/:id/finish', async (req, res) => {
  const { id } = req.params;
  const { userId, role } = req.body;

  if (!userId && role !== 'ADMIN') {
    return res.status(400).json({ error: 'userId ou role ADMIN obrigatório' });
  }

  try {
    const appointment = await prisma.appointment.findUnique({
      where: { id: Number(id) }
    });

    if (!appointment) {
      return res.status(404).json({ error: 'agendamento não encontrado' });
    }

    if (role !== 'ADMIN' && appointment.userId !== Number(userId)) {
      return res.status(403).json({ error: 'permissão negada' });
    }

    const updatedAppointment = await prisma.appointment.update({
      where: { id: Number(id) },
      data: { status: 'DONE' }
    });

    await prisma.log.create({
      data: {
        message: `Agendamento finalizado: ID ${id}`
      }
    });

    return res.json(updatedAppointment);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: 'erro interno' });
  }
});

// --------------------
// START SERVER
// --------------------
app.listen(3000, () => {
  console.log('Servidor rodando na porta 3000');
});
