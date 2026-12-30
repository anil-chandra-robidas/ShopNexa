import bcrypt from "bcryptjs";

const SALT_ROUNDS = 12;

// Precomputed valid bcrypt hash used to equalize login timing when an email is not found.
const DUMMY_PASSWORD_HASH = bcrypt.hashSync(
  "ShopNexa_Dummy_Password_#9fK2mP!",
  SALT_ROUNDS,
);

export const hashPassword = async (plainPassword) =>
  bcrypt.hash(plainPassword, SALT_ROUNDS);

export const verifyPassword = async (plainPassword, passwordHash) =>
  bcrypt.compare(plainPassword, passwordHash || DUMMY_PASSWORD_HASH);
