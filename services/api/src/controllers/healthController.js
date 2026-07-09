function health(_req, res) {
  res.success("API healthy", { status: "ok", service: "api", app: "Raghavendra Medicals" });
}

module.exports = { health };
