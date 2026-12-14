// Waits for `work`, but fails once `ms` has passed without an answer.
const withTimeLimit = (work, ms) => {
  let timer;
  const limit = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`No answer within ${ms} ms`)), ms);
  });
  return Promise.race([work, limit]).finally(() => clearTimeout(timer));
};

export default withTimeLimit;
