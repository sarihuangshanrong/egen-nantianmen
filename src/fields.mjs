export const label = value => typeof value === "string" && value.trim() === value && value.length > 0 && value.length <= 128 && !/[\x00-\x1f\x7f]/.test(value);
export const quantity = value => Number.isSafeInteger(value) && value > 0;

export function fields(object, schema, location) {
  if (!object || typeof object !== "object" || Array.isArray(object)) throw new Error(location + ": expected object");
  for (const [name, valid] of Object.entries(schema)) {
    if (!Object.hasOwn(object, name) || !valid(object[name])) throw new Error(location + "." + name + ": missing or invalid");
  }
  for (const name of Object.keys(object)) {
    if (!Object.hasOwn(schema, name)) throw new Error(location + ": unexpected field " + JSON.stringify(name));
  }
}

export const auditKey = x => typeof x === "string" && /^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,95}$/.test(x);
export const auditTime = x => typeof x === "string" && x.length === 24 && new Date(x).toISOString() === x;
