const express = require('express');
const controllerVeiculos = require('./controllers/controllerVeiculos');
const controllerUsuarios = require('./controllers/controllerUsuarios');
const auth = require('./middlewares/auth');

const router = express.Router();

// Usuários (públicas)
router.post('/usuarios', controllerUsuarios.createUser);
router.post('/login', controllerUsuarios.authUser);

// Veículos - consultas (públicas)
router.get('/veiculos', controllerVeiculos.listar);
router.get('/veiculos/:id', controllerVeiculos.buscarPorId);

// Veículos - alterações (protegidas por token)
router.post('/veiculos', auth, controllerVeiculos.criar);
router.put('/veiculos/:id', auth, controllerVeiculos.atualizar);
router.delete('/veiculos/:id', auth, controllerVeiculos.remover);

module.exports = router;
