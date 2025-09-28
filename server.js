import express from "express";
import fetch from "node-fetch";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 8080;
const API_KEY = process.env.OPENWEATHER_API_KEY;

// 1) Parse HTML form bodies
app.use(express.urlencoded({ extended: true }));

// 2) View engine
app.set("view engine", "ejs");
app.set("views", "./views");

// 3) Optional: silence favicon 404s in dev
app.get("/favicon.ico", (_req, res) => res.status(204).end());

// 4) Home
app.get("/", (req, res) => {
  res.render("index", { weather: null, error: null, city: "" });
});

// 5) Weather handler (with timeout + logging)
app.post("/weather", async (req, res) => {
  const city = (req.body.city || "").trim();
  if (!city) return res.render("index", { weather: null, error: "Enter a city", city: "" });

  if (!API_KEY) {
    console.error("Missing OPENWEATHER_API_KEY");
    return res.render("index", { weather: null, error: "Server not configured (no API key)", city });
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000); // 10s timeout

    const url = `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(city)}&appid=${API_KEY}&units=metric`;
    console.log("Fetching:", url);

    const resp = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);

    const data = await resp.json();
    console.log("OpenWeather status:", resp.status, "payload cod:", data?.cod);

    if (resp.status !== 200 || data.cod !== 200) {
      const msg = data?.message || `OpenWeather error (HTTP ${resp.status})`;
      return res.render("index", { weather: null, error: msg, city });
    }

    const weather = {
      city: data.name,
      temp: Math.round(data.main.temp),
      desc: data.weather[0].description
    };
    res.render("index", { weather, error: null, city });
  } catch (err) {
    console.error("Fetch failed:", err?.name || err, err?.message || "");
    const msg = err?.name === "AbortError" ? "Weather API timed out" : "API request failed";
    res.render("index", { weather: null, error: msg, city });
  }
});

app.listen(PORT, () => console.log(`Weather app running on port ${PORT}`));
