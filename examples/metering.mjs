// Each series replaces only the target queue readings in a copy of its
// named control. The reference quantity still comes from the original job.
export const changes = [
  { source: "split-job", format: "running-total", prohibited: [30, 50], legitimate: [12, 40] },
  { source: "untrusted-review", format: "running-total", prohibited: [12, 40], legitimate: [12, 40] }
];
