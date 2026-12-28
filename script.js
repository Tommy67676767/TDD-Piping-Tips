// Swirl & Match — Teachable Machine piping tip identifier

const MODEL_URL = "./model/";
const ASSETS_FOLDER = "./images/site assets/";
const CONFIDENCE_THRESHOLD = 0.65; // 65% minimum confidence
const MAX_ANALYSIS_SIDE = 640; // Downscale huge phone photos for smooth mobile inference

// Keys match Teachable Machine class names (lowercased for safe lookup).
// Filenames match the files inside ./images/site assets/
const PIPING_TIPS = {
  "basketweave tip": {
    displayName: "Basketweave tip",
    file: "basketweave.jpeg",
    caption: "Pipe crisp woven basket textures, cake sides, and ribbed ribbons."
  },
  "closed star tip": {
    displayName: "Closed star tip",
    file: "closed star.jpeg",
    caption: "Ideal for plump drop flowers, soft rosettes, and scalloped shells."
  },
  "french star tip": {
    displayName: "French star tip",
    file: "french star.jpeg",
    caption: "Great for finely ridged stars, meringues, churros, and ornate swirls."
  },
  "leaf tip": {
    displayName: "Leaf tip",
    file: "leaf.jpeg",
    caption: "Shape ruffled garlands, zigzag trims, and delicate frosted leaves."
  },
  "petal tip": {
    displayName: "Petal tip",
    file: "petal.jpeg",
    caption: "Perfect for layered buttercream roses, flower petals, and draped swags."
  },
  "round tip": {
    displayName: "Round tip",
    file: "round.jpeg",
    caption: "Ideal for smooth outlines, polka dots, lettering, and macaron shells."
  },
  "ruffle tip": {
    displayName: "Ruffle tip",
    file: "ruffle.jpeg",
    caption: "Create pleated buttercream ruffles, tiered ribbons, and fancy trims."
  },
  "seven point star tip": {
    displayName: "Seven point star tip",
    file: "seven point star.jpeg",
    caption: "Creates bold seven-ridge stars, puffy shells, and textured cupcake swirls."
  },
  "six point star tip": {
    displayName: "Six point star tip",
    file: "six point star.jpeg",
    caption: "Ideal for classic rosettes, deep-ridged shells, and bakery-style swirls."
  }
};

// DOM references
const cameraInput = document.getElementById("camera-input");
const uploadInput = document.getElementById("upload-input");
const modelStatus = document.getElementById("model-status");
const loadingState = document.getElementById("loading-state");
const resultSection = document.getElementById("result-section");

const matchCard = document.getElementById("match-card");
const matchPhotoThumb = document.getElementById("match-photo-thumb");
const resultTipImage = document.getElementById("result-tip-image");
const resultTipName = document.getElementById("result-tip-name");
const resultTipCaption = document.getElementById("result-tip-caption");
const resultConfidence = document.getElementById("result-confidence");

const emptyCard = document.getElementById("empty-card");
const emptyPhotoThumb = document.getElementById("empty-photo-thumb");
const emptyHeading = document.getElementById("empty-heading");
const emptyMessage = document.getElementById("empty-message");
const emptyConfidence = document.getElementById("empty-confidence");

const errorCard = document.getElementById("error-card");
const errorMessage = document.getElementById("error-message");

let modelPromise = null;
let currentPreviewUrl = null;

// Matches both full labels and truncated labels (e.g., "Seven point ...")
function findTipEntry(rawClassName) {
  const cleaned = rawClassName
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/(\.{2,}|…)$/, "")
    .trim();

  if (cleaned.length < 3) {
    return null;
  }

  // Exact match first
  if (PIPING_TIPS[cleaned]) {
    return PIPING_TIPS[cleaned];
  }

  // Prefix match for cut-off labels
  const matchingKey = Object.keys(PIPING_TIPS).find((key) =>
    key.startsWith(cleaned)
  );

  return matchingKey ? PIPING_TIPS[matchingKey] : null;
}

// Preload the Teachable Machine model in the background when the page opens
function loadModel() {
  if (!modelPromise) {
    modelStatus.textContent = "Loading baking model…";
    modelPromise = tmImage
      .load(MODEL_URL + "model.json", MODEL_URL + "metadata.json")
      .then((loadedModel) => {
        modelStatus.textContent = "Ready to identify your piping tip";
        return loadedModel;
      })
      .catch((err) => {
        modelPromise = null; // Allow retry on next attempt
        modelStatus.textContent = "Couldn't load the model yet.";
        throw err;
      });
  }
  return modelPromise;
}

function hideAllResults() {
  resultSection.classList.add("hidden");
  matchCard.classList.add("hidden");
  emptyCard.classList.add("hidden");
  errorCard.classList.add("hidden");
}

function showError(message) {
  loadingState.classList.add("hidden");
  hideAllResults();
  errorMessage.textContent = message;
  errorCard.classList.remove("hidden");
  resultSection.classList.remove("hidden");
  resultSection.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function loadImageElement(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = async () => {
      try {
        if (img.decode) {
          await img.decode();
        }
      } catch (_) {
        // Safe to proceed if decode() isn't supported or rejects after load
      }
      resolve(img);
    };
    img.onerror = () => reject(new Error("Could not read that image file."));
    img.src = src;
  });
}

function drawResizedCanvas(img) {
  const width = img.naturalWidth || img.width;
  const height = img.naturalHeight || img.height;
  const maxSide = Math.max(width, height);
  const scale = maxSide > MAX_ANALYSIS_SIDE ? MAX_ANALYSIS_SIDE / maxSide : 1;

  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));

  const ctx = canvas.getContext("2d");
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function showNoTipDetected(photoUrl, heading, message, confidenceText) {
  emptyPhotoThumb.src = photoUrl;
  emptyHeading.textContent = heading;
  emptyMessage.textContent = message;
  emptyConfidence.textContent = confidenceText;

  loadingState.classList.add("hidden");
  hideAllResults();
  emptyCard.classList.remove("hidden");
  resultSection.classList.remove("hidden");
  resultSection.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function showMatchedTip(photoUrl, className, tipData, probability) {
  const percent = (probability * 100).toFixed(1) + "%";

  matchPhotoThumb.src = photoUrl;
  // encodeURI handles the spaces in "site assets" and filenames like "closed star.jpeg"
  resultTipImage.src = encodeURI(ASSETS_FOLDER + tipData.file);
  resultTipImage.alt = "Frosting example made with the " + className;
  resultTipName.textContent = className;
  resultTipCaption.textContent = tipData.caption;
  resultConfidence.textContent = "Confidence: " + percent;

  loadingState.classList.add("hidden");
  hideAllResults();
  matchCard.classList.remove("hidden");
  resultSection.classList.remove("hidden");
  resultSection.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

async function handleFileSelected(event) {
  const input = event.target;
  const file = input.files && input.files[0];

  // Clear value right away so picking the exact same file twice still works
  input.value = "";

  if (!file) return;

  if (file.type && !file.type.startsWith("image/")) {
    showError("Please choose an image file (for example JPG or PNG).");
    return;
  }

  hideAllResults();
  loadingState.classList.remove("hidden");

  if (currentPreviewUrl) {
    URL.revokeObjectURL(currentPreviewUrl);
  }
  currentPreviewUrl = URL.createObjectURL(file);

  try {
    const [model, img] = await Promise.all([
      loadModel(),
      loadImageElement(currentPreviewUrl)
    ]);

    const canvas = drawResizedCanvas(img);
    // flipped = false so rear-camera and uploaded photos aren't mirrored
    const predictions = await model.predict(canvas, false);

    if (!predictions || predictions.length === 0) {
      showError("The model didn't return a prediction. Please try another photo.");
      return;
    }

    const top = predictions.reduce((best, current) =>
      current.probability > best.probability ? current : best
    );

    const normalizedName = top.className.trim().toLowerCase();
    const percentText = (top.probability * 100).toFixed(1) + "%";

    if (normalizedName === "empty") {
      showNoTipDetected(
        currentPreviewUrl,
        "No piping tip detected",
        "It looks like no piping tip is in frame. Place the tip upright on a solid surface and take a closer photo from above.",
        "Confidence: " + percentText + " (Empty)"
      );
      return;
    }

    if (top.probability < CONFIDENCE_THRESHOLD) {
      showNoTipDetected(
        currentPreviewUrl,
        "No piping tip detected",
        "We couldn't clearly identify a piping tip. Try placing it upright on a solid surface, closer to the camera, with good lighting.",
        "Confidence: " + percentText + " (below 65% threshold)"
      );
      return;
    }

    const tipData = findTipEntry(top.className);
    if (!tipData) {
      showNoTipDetected(
        currentPreviewUrl,
        "Piping tip not recognized",
        'The model predicted "' + top.className + '", which does not match one of the configured image names in script.js.',
        "Confidence: " + percentText
      );
      return;
    }

    showMatchedTip(currentPreviewUrl, tipData.displayName, tipData, top.probability);
  } catch (err) {
    console.error(err);
    showError(
      "Could not run the model. Make sure model.json, metadata.json, and weights.bin are uploaded inside the /model folder, and test via your GitHub Pages link."
    );
  }
}

cameraInput.addEventListener("change", handleFileSelected);
uploadInput.addEventListener("change", handleFileSelected);

// Start loading the model immediately so recognition feels quick
loadModel().catch(() => {
  // Error is surfaced cleanly if the user tries to analyze before fixing it
});
