const { execSync } = require("child_process");

const PORTS = [4000, 4100, 4200];

function findPidsForPort(port) {
  try {
    const output = execSync(`netstat -ano -p tcp | findstr :${port}`, {
      stdio: ["ignore", "pipe", "ignore"],
      encoding: "utf8"
    });

    const pids = output
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .filter((line) => line.includes(`:${port}`))
      .map((line) => line.split(/\s+/).pop())
      .filter((pid) => pid && /^\d+$/.test(pid));

    return [...new Set(pids)];
  } catch (_error) {
    return [];
  }
}

function killPid(pid, port) {
  try {
    execSync(`taskkill /PID ${pid} /F`, { stdio: ["ignore", "ignore", "ignore"] });
    console.log(`Killed PID ${pid} on port ${port}`);
  } catch (_error) {
    console.log(`Skipped PID ${pid} on port ${port}`);
  }
}

for (const port of PORTS) {
  const pids = findPidsForPort(port);
  for (const pid of pids) {
    killPid(pid, port);
  }
}

console.log("Port cleanup complete");
