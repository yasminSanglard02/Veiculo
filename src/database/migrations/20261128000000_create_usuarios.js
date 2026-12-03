// Cria a tabela "usuarios" (Etapa 2 - autenticação)
exports.up = async function (knex) {
  const existe = await knex.schema.hasTable('usuarios');
  if (existe) return;

  await knex.schema.createTable('usuarios', (table) => {
    table.increments('id').primary();
    table.string('nome', 100).notNullable();
    table.string('email', 150).notNullable().unique();
    table.string('senha', 100).notNullable(); // guarda somente o hash do bcrypt
    table.integer('level').notNullable().defaultTo(1); // 1 = comum, 2 = administrador
  });
};

exports.down = async function (knex) {
  await knex.schema.dropTableIfExists('usuarios');
};
