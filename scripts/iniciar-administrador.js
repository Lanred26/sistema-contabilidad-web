const auth = require('../src/services/auth.service');
const database = require('../src/config/database');

function required(name) {
  const value = process.env[name];
  if (!value || !value.trim()) {
    throw new Error(`Falta la variable obligatoria ${name}.`);
  }
  return value.trim();
}

async function main() {
  const email = required('INITIAL_ADMIN_EMAIL');
  const password = required('INITIAL_ADMIN_PASSWORD');
  const name = required('INITIAL_ADMIN_NAME');
  const companyName = required('INITIAL_COMPANY_NAME');

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('INITIAL_ADMIN_EMAIL no es un correo válido.');
  }
  if (password.length < 12 || password.length > 128) {
    throw new Error('INITIAL_ADMIN_PASSWORD debe tener entre 12 y 128 caracteres.');
  }

  await auth.createDevelopmentUser({ email, password, name, companyName });
  process.stdout.write('Administrador inicial creado.\n');
}

main()
  .catch((error) => {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  })
  .finally(() => database.close());
