import * as v from "valibot";

export default {
  server: {},
  client: {
    VITE_APP_NAME: v.optional(v.pipe(v.string(), v.minLength(1)), "Riyaz Studio"),
  },
};
