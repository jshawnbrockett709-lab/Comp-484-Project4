/* CSUN Map Quiz */

// Each location is an object: a name and the box that counts as correct.
// Box edges are approximate. Adjust them using the console output (see onGuess).
const LOCATIONS = [
  { name: "Alumni Relations, Reseda Annex (A4)",
    bounds: { north: 34.24030, south: 34.23945, east: -118.53535, west: -118.53650 } },
  { name: "the University Library",
    bounds: { north: 34.24050, south: 34.23950, east: -118.52855, west: -118.53010 } },
  { name: "the Campus Store",
    bounds: { north: 34.23775, south: 34.23700, east: -118.52765, west: -118.52870 } },
  { name: "The Soraya",
    bounds: { north: 34.23660, south: 34.23540, east: -118.52780, west: -118.52935 } },
  { name: "the Student Recreation Center",
    bounds: { north: 34.24040, south: 34.23935, east: -118.52420, west: -118.52565 } }
];

// The area that must always be visible
const CAMPUS = { north: 34.2425, south: 34.2345, east: -118.5235, west: -118.5375 };

// Light map with clear colors. All labels are hidden so answers are not given away.
const MAP_STYLE = [
  { elementType: "labels", stylers: [{ visibility: "off" }] },
  { featureType: "landscape", elementType: "geometry", stylers: [{ color: "#f2efe9" }] },
  { featureType: "landscape.man_made", elementType: "geometry.fill", stylers: [{ color: "#d9d4cc" }] },
  { featureType: "landscape.man_made", elementType: "geometry.stroke",
    stylers: [{ color: "#4a4540" }, { weight: 1.5 }, { visibility: "on" }] },
  { featureType: "poi", elementType: "geometry", stylers: [{ color: "#e3dfd6" }] },
  { featureType: "poi.park", elementType: "geometry", stylers: [{ color: "#b5dba0" }] },
  { featureType: "poi.school", elementType: "geometry", stylers: [{ color: "#e3dfd6" }] },
  { featureType: "road", elementType: "geometry.fill", stylers: [{ color: "#ffffff" }] },
  { featureType: "road", elementType: "geometry.stroke", stylers: [{ color: "#c9c5bc" }] },
  { featureType: "water", stylers: [{ color: "#9ccbe8" }] }
];
// Sound effects, stored in the sounds folder
const SUCCESS_SOUNDS = [
  "anime-wow-sound-effect.mp3",
  "hooray-tiktok-sound.mp3",
  "i-cant-stop-winning.mp3",
  "sfx-parry.mp3",
  "yeah_baby.mp3"
].map(file => new Audio(`sounds/${file}`));

const FAIL_SOUNDS = [
  "aw-dangit.mp3",
  "fahhh_KcgAXfs.mp3",
  "oh-brother-this-guy-stinks.mp3",
  "scp-containment-breach-femur-breaker-sounds-mp3cut_4z10EPgL.mp3",
  "spongebob-fail.mp3"
].map(file => new Audio(`sounds/${file}`));

let successQueue = []; // success sounds not yet played this game
let failQueue = [];    // fail sounds not yet played this game
let playing;           // the sound currently playing

let map, timerId, startTime;
let current = 0;      // index of the question being asked
let correct = 0;      // number answered correctly
let rectangles = [];  // boxes drawn on the map

// Called by the Google Maps script once it has loaded
function initMap() {
  map = new google.maps.Map(document.getElementById("map"), {
    center: { lat: 34.2385, lng: -118.5305 },
    zoom: 16,
    styles: MAP_STYLE,
    isFractionalZoomEnabled: true,
    // Turn off all panning and zooming
    disableDefaultUI: true,
    gestureHandling: "none",
    keyboardShortcuts: false,
    disableDoubleClickZoom: true,
    clickableIcons: false
  });
  map.fitBounds(CAMPUS, 0);
  $(window).on("resize", () => map.fitBounds(CAMPUS, 0));
  map.addListener("dblclick", onGuess);
  $("#again").on("click", startGame);
  startGame();
}

// Google calls this if the API key is rejected
function gm_authFailure() {
  $(".help").text("The map key was rejected. Check the key in index.html.");
}

// Reset everything and ask the first question
function startGame() {
  current = 0;
  correct = 0;
  stopSound();
  successQueue = shuffle(SUCCESS_SOUNDS);
  failQueue = shuffle(FAIL_SOUNDS);
  rectangles.forEach(box => box.setMap(null));
  rectangles = [];
  $("#log").empty();
  $("#final").prop("hidden", true);
  showBest();
  clearInterval(timerId);
  startTime = Date.now();
  $("#time").text("0:00");
  timerId = setInterval(() => $("#time").text(formatTime(elapsed())), 500);
  askQuestion();
}

function askQuestion() {
  const li = $("<li>").text(`Where is ${LOCATIONS[current].name}?`);
  $("#log").append(li);
  li[0].scrollIntoView({ block: "nearest" });
}

// Check the spot the user double clicked
function onGuess(event) {
  // Handy for tuning the boxes: open the browser console
  console.log(event.latLng.toString());
  if (current >= LOCATIONS.length) return; // game is over

  const spot = LOCATIONS[current];
  const isRight = new google.maps.LatLngBounds(
    { lat: spot.bounds.south, lng: spot.bounds.west },
    { lat: spot.bounds.north, lng: spot.bounds.east }
  ).contains(event.latLng);

  if (isRight) correct++;
  playSound(isRight ? successQueue : failQueue);
  drawBox(spot.bounds, isRight ? "#35d07f" : "#ff2d37");

  $("#log li").last()
    .addClass(isRight ? "right" : "wrong")
    .append($("<span class='result'>").text(
      isRight ? "✓ Nice locating! Try another one!" : "✗ You missed that one! Try another!"));

  current++;
  if (current < LOCATIONS.length) askQuestion();
  else endGame();
}

// Return a shuffled copy of a list (Fisher-Yates shuffle)
function shuffle(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Take the next sound off the queue, so it cannot repeat this game
function playSound(queue) {
  stopSound(); // avoid two clips talking over each other
  playing = queue.pop();
  if (!playing) return;
  playing.currentTime = 0;
  playing.play().catch(err => console.log("Sound did not play:", err.message));
}

function stopSound() {
  if (playing) playing.pause();
}

// Show the correct area, with a short pulse animation
function drawBox(bounds, color) {
  const box = new google.maps.Rectangle({
    map, bounds,
    strokeColor: color,
    strokeWeight: 3,
    fillColor: color,
    fillOpacity: 0.85,
    clickable: false // lets double clicks pass through to the map
  });
  rectangles.push(box);
  let opacity = 0.85;
  const fade = setInterval(() => {
    opacity -= 0.05;
    box.setOptions({ fillOpacity: opacity });
    if (opacity <= 0.4) clearInterval(fade);
  }, 50);
}

function endGame() {
  clearInterval(timerId);
  const seconds = elapsed();
  $("#time").text(formatTime(seconds));
  $("#score").text(`${correct} Correct, ${LOCATIONS.length - correct} Incorrect`);
  $("#final").prop("hidden", false)[0].scrollIntoView({ block: "nearest" });
  saveBest(correct, seconds);
}

// High score: more correct wins, a faster time breaks ties
function loadBest() {
  try { return JSON.parse(localStorage.getItem("mapQuizBest")); }
  catch (e) { return null; }
}
function saveBest(score, seconds) {
  const best = loadBest();
  if (!best || score > best.score || (score === best.score && seconds < best.seconds)) {
    try { localStorage.setItem("mapQuizBest", JSON.stringify({ score, seconds })); }
    catch (e) { /* storage blocked: skip */ }
    showBest();
  }
}
function showBest() {
  const best = loadBest();
  if (best) $("#best").text(`${best.score}/${LOCATIONS.length} in ${formatTime(best.seconds)}`);
}

function elapsed() {
  return Math.floor((Date.now() - startTime) / 1000);
}
function formatTime(total) {
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}
