/* ============================
   app.js — WeatherNow Logic
   APIs used (both FREE, no key):
   - Open-Meteo Geocoding: geocode city name → lat/lon
   - Open-Meteo Weather: lat/lon → weather data
============================ */

// ─── State ───────────────────────────────────────────────
let currentTempC = null;
let currentFeelsLikeC = null;
let currentUnit = 'C';
let activeChip = null;

// ─── DOM Refs ─────────────────────────────────────────────
const cityInput    = document.getElementById('cityInput');
const searchBtn    = document.getElementById('searchBtn');
const loader       = document.getElementById('loader');
const errorCard    = document.getElementById('errorCard');
const errorMsg     = document.getElementById('errorMsg');
const weatherCard  = document.getElementById('weatherCard');
const suggestions  = document.getElementById('suggestions');
const cityChips    = document.getElementById('cityChips');

// ─── WMO Weather Codes → description + emoji ──────────────
function interpretWeatherCode(code) {
  const map = {
    0:  { desc: 'Clear sky',            emoji: '☀️' },
    1:  { desc: 'Mainly clear',         emoji: '🌤️' },
    2:  { desc: 'Partly cloudy',        emoji: '⛅' },
    3:  { desc: 'Overcast',             emoji: '☁️' },
    45: { desc: 'Foggy',                emoji: '🌫️' },
    48: { desc: 'Icy fog',              emoji: '🌫️' },
    51: { desc: 'Light drizzle',        emoji: '🌦️' },
    53: { desc: 'Moderate drizzle',     emoji: '🌦️' },
    55: { desc: 'Dense drizzle',        emoji: '🌧️' },
    61: { desc: 'Slight rain',          emoji: '🌧️' },
    63: { desc: 'Moderate rain',        emoji: '🌧️' },
    65: { desc: 'Heavy rain',           emoji: '🌧️' },
    71: { desc: 'Slight snow',          emoji: '🌨️' },
    73: { desc: 'Moderate snow',        emoji: '❄️' },
    75: { desc: 'Heavy snow',           emoji: '❄️' },
    77: { desc: 'Snow grains',          emoji: '🌨️' },
    80: { desc: 'Slight rain showers',  emoji: '🌦️' },
    81: { desc: 'Moderate rain showers',emoji: '🌧️' },
    82: { desc: 'Violent rain showers', emoji: '⛈️' },
    85: { desc: 'Snow showers',         emoji: '🌨️' },
    86: { desc: 'Heavy snow showers',   emoji: '❄️' },
    95: { desc: 'Thunderstorm',         emoji: '⛈️' },
    96: { desc: 'Thunderstorm w/ hail', emoji: '⛈️' },
    99: { desc: 'Thunderstorm w/ heavy hail', emoji: '⛈️' },
  };
  return map[code] ?? { desc: 'Unknown', emoji: '🌡️' };
}

// ─── Temperature helpers ───────────────────────────────────
function toF(c) { return +(c * 9/5 + 32).toFixed(1); }

function displayTemp(c) {
  return currentUnit === 'C'
    ? `${Math.round(c)}°C`
    : `${Math.round(toF(c))}°F`;
}

// ─── Unit toggle ───────────────────────────────────────────
window.switchUnit = function (unit) {
  if (currentUnit === unit || currentTempC === null) return;
  currentUnit = unit;

  document.getElementById('btnC').classList.toggle('active', unit === 'C');
  document.getElementById('btnF').classList.toggle('active', unit === 'F');

  document.getElementById('tempValue').textContent  = displayTemp(currentTempC);
  document.getElementById('feelsLike').textContent  = displayTemp(currentFeelsLikeC);
};

// ─── UI State helpers ──────────────────────────────────────
function showLoader()  {
  loader.style.display      = 'flex';
  weatherCard.style.display = 'none';
  errorCard.style.display   = 'none';
}

function showWeather() {
  loader.style.display      = 'none';
  weatherCard.style.display = 'block';
  errorCard.style.display   = 'none';
}

function showError(msg) {
  loader.style.display      = 'none';
  weatherCard.style.display = 'none';
  errorCard.style.display   = 'flex';
  errorMsg.textContent      = msg;
}

function hideAll() {
  loader.style.display      = 'none';
  weatherCard.style.display = 'none';
  errorCard.style.display   = 'none';
}

// ─── Geocoding ─────────────────────────────────────────────
async function geocodeCity(name) {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=5&language=en&format=json`;
  const res  = await fetch(url);
  const data = await res.json();
  if (!data.results || data.results.length === 0) return null;
  return data.results; // array of results
}

// ─── Fetch Weather ─────────────────────────────────────────
async function fetchWeather(lat, lon) {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}`
    + `&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,visibility`
    + `&wind_speed_unit=kmh&timezone=auto`;
  const res  = await fetch(url);
  const data = await res.json();
  return data.current;
}

// ─── Render Weather Card ───────────────────────────────────
function renderWeather(cityName, country, weatherData) {
  const { desc, emoji } = interpretWeatherCode(weatherData.weather_code);
  currentTempC      = weatherData.temperature_2m;
  currentFeelsLikeC = weatherData.apparent_temperature;

  document.getElementById('cityName').textContent    = cityName;
  document.getElementById('countryName').textContent = country ?? '';
  document.getElementById('weatherEmoji').textContent = emoji;
  document.getElementById('tempValue').textContent   = displayTemp(currentTempC);
  document.getElementById('weatherDesc').textContent = desc;
  document.getElementById('humidity').textContent    = `${weatherData.relative_humidity_2m}%`;
  document.getElementById('windSpeed').textContent   = `${weatherData.wind_speed_10m} km/h`;
  document.getElementById('feelsLike').textContent   = displayTemp(currentFeelsLikeC);

  const vis = weatherData.visibility;
  document.getElementById('visibility').textContent  =
    vis != null ? (vis >= 1000 ? `${(vis / 1000).toFixed(1)} km` : `${vis} m`) : '—';

  const now = new Date();
  document.getElementById('lastUpdated').textContent =
    `Updated at ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;

  showWeather();
}

// ─── Main Search Trigger ───────────────────────────────────
async function doSearch(cityQuery) {
  const query = cityQuery || cityInput.value.trim();
  if (!query) return;

  hideSuggestions();
  showLoader();

  try {
    const results = await geocodeCity(query);
    if (!results) {
      showError(`❌ No city found for "${query}". Try a different name.`);
      return;
    }

    // Use the first result
    const top    = results[0];
    const lat    = top.latitude;
    const lon    = top.longitude;
    const name   = top.name;
    const country = [top.admin1, top.country].filter(Boolean).join(', ');

    const weather = await fetchWeather(lat, lon);
    renderWeather(name, country, weather);

  } catch (err) {
    console.error(err);
    showError('⚠️ Failed to fetch weather. Check your internet connection.');
  }
}

// ─── Suggestions (live autocomplete) ──────────────────────
let suggestTimer = null;

function hideSuggestions() {
  suggestions.style.display = 'none';
  suggestions.innerHTML = '';
}

cityInput.addEventListener('input', () => {
  clearTimeout(suggestTimer);
  const val = cityInput.value.trim();

  if (val.length < 2) { hideSuggestions(); return; }

  suggestTimer = setTimeout(async () => {
    try {
      const results = await geocodeCity(val);
      if (!results) { hideSuggestions(); return; }

      suggestions.innerHTML = '';
      results.forEach(r => {
        const item = document.createElement('div');
        item.className = 'suggestion-item';
        item.innerHTML = `
          <span class="sug-name">${r.name}</span>
          <span class="sug-country">${[r.admin1, r.country].filter(Boolean).join(', ')}</span>
        `;
        item.addEventListener('click', () => {
          cityInput.value = r.name;
          hideSuggestions();
          doSearch(r.name);
        });
        suggestions.appendChild(item);
      });

      suggestions.style.display = 'block';
    } catch { hideSuggestions(); }
  }, 350);
});

// Close suggestions on outside click
document.addEventListener('click', e => {
  if (!e.target.closest('.search-wrapper')) hideSuggestions();
});

// ─── Search Button & Enter key ─────────────────────────────
searchBtn.addEventListener('click', () => doSearch());

cityInput.addEventListener('keydown', e => {
  if (e.key === 'Enter') doSearch();
});

// ─── Popular City Chips ────────────────────────────────────
cityChips.addEventListener('click', e => {
  const chip = e.target.closest('.chip');
  if (!chip) return;

  // Toggle active chip style
  if (activeChip) activeChip.classList.remove('active');
  chip.classList.add('active');
  activeChip = chip;

  const city = chip.dataset.city;
  cityInput.value = city;
  doSearch(city);
});
