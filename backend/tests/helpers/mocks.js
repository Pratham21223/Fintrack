const createReq = (overrides = {}) => ({
  body: {},
  headers: {},
  params: {},
  query: {},
  ...overrides,
});

const createRes = () => {
  const res = {};
  res.status = jest.fn(() => res);
  res.json = jest.fn(() => res);
  return res;
};

const createNext = () => jest.fn();

module.exports = { createReq, createRes, createNext };
