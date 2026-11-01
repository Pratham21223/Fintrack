const bcrypt = require("bcryptjs");
const { User } = require("../../models/userModel");

const validUser = () => ({
  name: "Test User",
  email: "test@test.com",
  password: "secret1",
});

describe("User model", () => {
  it("accepts a valid user and applies defaults", () => {
    const user = new User(validUser());

    expect(user.validateSync()).toBeUndefined();
    expect(user.role).toBe("viewer");
    expect(user.isActive).toBe(true);
  });

  it("accepts every allowed role", () => {
    for (const role of ["viewer", "analyst", "admin"]) {
      const user = new User({ ...validUser(), role });

      expect(user.validateSync()).toBeUndefined();
      expect(user.role).toBe(role);
    }
  });

  it("rejects invalid roles", () => {
    const user = new User({ ...validUser(), role: "superadmin" });

    const error = user.validateSync();

    expect(error.errors.role).toBeDefined();
  });

  it("requires name, email, and password", () => {
    const user = new User({});
    const error = user.validateSync();

    expect(error.errors.name).toBeDefined();
    expect(error.errors.email).toBeDefined();
    expect(error.errors.password).toBeDefined();
  });

  it("enforces a unique email index", () => {
    const indexes = User.schema.indexes();

    expect(indexes).toEqual(
      expect.arrayContaining([[{ email: 1 }, { unique: true }]]),
    );
  });

  it("hashes the password in the save hook", async () => {
    const user = new User(validUser());

    await User.schema.s.hooks.execPre("save", user, []);

    expect(user.password).not.toBe("secret1");
    await expect(bcrypt.compare("secret1", user.password)).resolves.toBe(true);
  });

  it("compares a candidate password with the stored hash", async () => {
    const user = new User(validUser());
    user.password = await bcrypt.hash("secret1", 4);

    await expect(user.comparePass("secret1")).resolves.toBe(true);
    await expect(user.comparePass("wrong")).resolves.toBe(false);
  });
});
