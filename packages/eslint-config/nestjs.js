/** @type {import("eslint").Linter.Config} */
module.exports = {
  extends: [require.resolve("./base.js")],
  rules: {
    // NestJS relies on decorators and constructor DI; these are idiomatic there.
    "@typescript-eslint/no-useless-constructor": "off",
    "@typescript-eslint/no-empty-function": [
      "error",
      { allow: ["constructors"] },
    ],
  },
};
