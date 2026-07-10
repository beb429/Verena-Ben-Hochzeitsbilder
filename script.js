/* ============================================================
   Hochzeit Verena & Ben – Bildergalerie
   Logik: Ordneransicht, Upload, Galerie, Lightbox
   Speicher: Supabase Storage
   ============================================================ */

/* ---- Supabase Client ---- */

let sb = null
let configOK = false

function initSupabase() {
  const notSet =
    !CONFIG.SUPABASE_URL ||
    !CONFIG.SUPABASE_KEY ||
    CONFIG.SUPABASE_URL.includes("HIER_DEINE") ||
    CONFIG.SUPABASE_KEY.includes("HIER_DEIN")

  if (notSet) {
    configOK = false
    return
  }

  sb = window.supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_KEY)
  configOK = true
}

/* ---- DOM-Referenzen ---- */

const el = (id) => document.getElementById(id)

const views = {
  folders: el("view-folders"),
  gallery: el("view-gallery"),
}

/* Marker-Datei, damit auch leere Ordner sichtbar bleiben */
const KEEP_FILE = ".keep"

const IMAGE_EXT = ["jpg", "jpeg", "png", "webp", "gif", "heic", "heif", "bmp", "avif"]

/* ---- State ---- */

let allFolders = []
let currentFolder = null
let currentImages = []
let lightboxIndex = 0

/* ============================================================
   Hilfsfunktionen
   ============================================================ */

function isImage(name) {
  const ext = name.split(".").pop().toLowerCase()
  return IMAGE_EXT.includes(ext)
}

function publicUrl(path) {
  return sb.storage.from(CONFIG.BUCKET).getPublicUrl(path).data.publicUrl
}

function sanitizeFolderName(name) {
  return name
    .trim()
    .replace(/[/\\]/g, "-")
    .replace(/\s+/g, " ")
    .slice(0, 80)
}

function showView(name) {
  Object.values(views).forEach((v) => v.classList.add("hidden"))
  views[name].classList.remove("hidden")
  window.scrollTo({ top: 0, behavior: "smooth" })
}

/* ============================================================
   Ordner laden
   ============================================================ */

async function loadFolders() {
  const grid = el("folder-grid")
  const status = el("folders-status")

  grid.innerHTML = ""
  status.classList.remove("hidden", "error")
  status.innerHTML = '<div class="spinner"></div>Ordner werden geladen …'

  try {
  const { data, error } = await sb.storage
    .from(CONFIG.BUCKET)
      .list("", { limit: 1000, sortBy: { column: "name", order: "asc" } })

    if (error) throw error

    // Ordner = Einträge ohne id (Prefixe)
    const folderNames = (data || []).filter((item) => item.id === null).map((item) => item.name)

    // Bilderanzahl je Ordner ermitteln
    const folders = await Promise.all(
      folderNames.map(async (name) => {
        const { data: files } = await sb.storage
          .from(CONFIG.BUCKET)
          .list(name, { limit: 1000 })
        const count = (files || []).filter((f) => f.name !== KEEP_FILE && isImage(f.name)).length
        const latest = (files || []).reduce((acc, f) => {
          const t = f.created_at || f.updated_at || 0
          return t > acc ? t : acc
        }, 0)
        return { name, count, latest }
      }),
    )

    allFolders = folders
    status.classList.add("hidden")
    renderFolders()
  } catch (err) {
    console.log("[v0] Fehler beim Laden der Ordner:", err.message)
    status.classList.remove("hidden")
    status.classList.add("error")
    status.textContent =
      "Ordner konnten nicht geladen werden. Bitte Supabase-Angaben und den öffentlichen Bucket prüfen."
  }
}

function renderFolders() {
  const grid = el("folder-grid")
  const search = el("folder-search").value.trim().toLowerCase()
  const sort = el("folder-sort").value

  let list = [...allFolders]

  if (search) {
    list = list.filter((f) => f.name.toLowerCase().includes(search))
  }

  list.sort((a, b) => {
    if (sort === "alpha") return a.name.localeCompare(b.name)
    if (sort === "count") return b.count - a.count
    // Standard & "newest": nach jüngstem Upload
    return String(b.latest).localeCompare(String(a.latest))
  })

  grid.innerHTML = ""

  if (list.length === 0) {
    grid.innerHTML =
      '<div class="status">Noch keine Ordner vorhanden. Erstelle oben den ersten Ordner.</div>'
    return
  }

  list.forEach((folder) => {
    const card = document.createElement("button")
    card.className = "folder-card"
    card.innerHTML = `
      <span class="icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M3 7a2 2 0 0 1 2-2h4l2 2h6a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        </svg>
      </span>
      <span class="name"></span>
      <span class="count"></span>
    `
    card.querySelector(".name").textContent = folder.name
    card.querySelector(".count").textContent =
      folder.count === 1 ? "1 Bild" : `${folder.count} Bilder`
    card.addEventListener("click", () => openFolder(folder.name))
    grid.appendChild(card)
  })
}

/* ============================================================
   Ordner erstellen
   ============================================================ */

function openCreateModal() {
  el("create-overlay").classList.remove("hidden")
  el("folder-name-input").value = ""
  setTimeout(() => el("folder-name-input").focus(), 50)
}

function closeCreateModal() {
  el("create-overlay").classList.add("hidden")
}

async function createFolder() {
  const raw = el("folder-name-input").value
  const name = sanitizeFolderName(raw)

  if (!name) {
    el("folder-name-input").focus()
    return
  }

  if (allFolders.some((f) => f.name.toLowerCase() === name.toLowerCase())) {
    // Ordner existiert – einfach öffnen
    closeCreateModal()
    openFolder(name)
    return
  }

  const btn = el("create-confirm")
  btn.disabled = true
  btn.textContent = "Erstellen …"

  try {
    // Platzhalter-Datei anlegen, damit der leere Ordner sichtbar bleibt
    const blob = new Blob([""], { type: "text/plain" })
    const { error } = await sb.storage
      .from(CONFIG.BUCKET)
      .upload(`${name}/${KEEP_FILE}`, blob, { upsert: true })

    if (error && !error.message.includes("exists")) throw error

    allFolders.push({ name, count: 0, latest: Date.now() })
    closeCreateModal()
    openFolder(name)
  } catch (err) {
    console.log("[v0] Fehler beim Erstellen des Ordners:", err.message)
    alert("Ordner konnte nicht erstellt werden: " + err.message)
  } finally {
    btn.disabled = false
    btn.textContent = "Erstellen"
  }
}

/* ============================================================
   Galerie eines Ordners
   ============================================================ */

async function openFolder(name) {
  currentFolder = name
  showView("gallery")

  el("gallery-title").textContent = name
  el("gallery-count").textContent = ""
  const grid = el("gallery-grid")
  grid.innerHTML = ""
  const status = el("gallery-status")
  status.classList.remove("hidden", "error")
  status.innerHTML = '<div class="spinner"></div>Bilder werden geladen …'

  try {
  const { data, error } = await sb.storage
    .from(CONFIG.BUCKET)
      .list(name, { limit: 2000, sortBy: { column: "created_at", order: "desc" } })

    if (error) throw error

    const files = (data || []).filter((f) => f.name !== KEEP_FILE && isImage(f.name))

    currentImages = files.map((f) => ({
      name: f.name,
      path: `${name}/${f.name}`,
      url: publicUrl(`${name}/${f.name}`),
    }))

    status.classList.add("hidden")
    renderGallery()
  } catch (err) {
    console.log("[v0] Fehler beim Laden der Bilder:", err.message)
    status.classList.remove("hidden")
    status.classList.add("error")
    status.textContent = "Bilder konnten nicht geladen werden."
  }
}

function renderGallery() {
  const grid = el("gallery-grid")
  el("gallery-count").textContent =
    currentImages.length === 1 ? "1 Bild" : `${currentImages.length} Bilder`

  grid.innerHTML = ""

  if (currentImages.length === 0) {
    grid.innerHTML =
      '<div class="status">Noch keine Bilder in diesem Ordner. Lade unten die ersten hoch.</div>'
    return
  }

  currentImages.forEach((img, index) => {
    const btn = document.createElement("button")
    btn.className = "thumb"
    const image = document.createElement("img")
    image.loading = "lazy"
    image.src = img.url
    image.alt = img.name
    btn.appendChild(image)
    btn.addEventListener("click", () => openLightbox(index))
    grid.appendChild(btn)
  })
}

/* ============================================================
   Upload
   ============================================================ */

async function handleFiles(fileList) {
  const files = Array.from(fileList).filter((f) => f.type.startsWith("image/") || isImage(f.name))
  if (files.length === 0) return

  const progress = el("upload-progress")
  const bar = el("upload-bar")
  progress.classList.remove("hidden")

  let done = 0
  let failed = 0

  for (const file of files) {
    const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${file.name.replace(
      /[^\w.\-]+/g,
      "_",
    )}`
    try {
      const { error } = await sb.storage
        .from(CONFIG.BUCKET)
        .upload(`${currentFolder}/${safeName}`, file, {
          cacheControl: "3600",
          upsert: false,
        })
      if (error) throw error
    } catch (err) {
      failed++
      console.log("[v0] Upload fehlgeschlagen:", file.name, err.message)
    }
    done++
    const pct = Math.round((done / files.length) * 100)
    bar.style.width = pct + "%"
    el("upload-text").textContent = `Hochgeladen: ${done} / ${files.length}`
  }

  el("upload-text").textContent =
    failed > 0 ? `Fertig – ${failed} fehlgeschlagen` : "Upload abgeschlossen"

  setTimeout(() => {
    progress.classList.add("hidden")
    bar.style.width = "0"
  }, 1500)

  await openFolder(currentFolder)
}

/* ============================================================
   Lightbox
   ============================================================ */

function openLightbox(index) {
  lightboxIndex = index
  el("lightbox").classList.remove("hidden")
  updateLightbox()
  document.addEventListener("keydown", lightboxKeys)
}

function closeLightbox() {
  el("lightbox").classList.add("hidden")
  document.removeEventListener("keydown", lightboxKeys)
}

function updateLightbox() {
  const img = currentImages[lightboxIndex]
  if (!img) return
  el("lb-image").src = img.url
  el("lb-image").alt = img.name
  el("lb-counter").textContent = `${lightboxIndex + 1} / ${currentImages.length}`
  const dl = el("lb-download")
  dl.href = img.url
  dl.setAttribute("download", img.name)
}

function nextImage() {
  lightboxIndex = (lightboxIndex + 1) % currentImages.length
  updateLightbox()
}

function prevImage() {
  lightboxIndex = (lightboxIndex - 1 + currentImages.length) % currentImages.length
  updateLightbox()
}

function lightboxKeys(e) {
  if (e.key === "Escape") closeLightbox()
  else if (e.key === "ArrowRight") nextImage()
  else if (e.key === "ArrowLeft") prevImage()
}

/* ============================================================
   Init & Events
   ============================================================ */

function bindEvents() {
  el("btn-create").addEventListener("click", openCreateModal)
  el("create-cancel").addEventListener("click", closeCreateModal)
  el("create-confirm").addEventListener("click", createFolder)
  el("create-overlay").addEventListener("click", (e) => {
    if (e.target === el("create-overlay")) closeCreateModal()
  })
  el("folder-name-input").addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.nativeEvent?.isComposing && e.keyCode !== 229) createFolder()
  })

  el("folder-search").addEventListener("input", renderFolders)
  el("folder-sort").addEventListener("change", renderFolders)

  el("btn-back").addEventListener("click", () => {
    showView("folders")
    loadFolders()
  })

  // Upload buttons
  const fileInput = el("file-input")
  el("btn-select").addEventListener("click", () => fileInput.click())
  fileInput.addEventListener("change", (e) => handleFiles(e.target.files))

  // Dropzone
  const dz = el("dropzone")
  ;["dragenter", "dragover"].forEach((ev) =>
    dz.addEventListener(ev, (e) => {
      e.preventDefault()
      dz.classList.add("dragover")
    }),
  )
  ;["dragleave", "drop"].forEach((ev) =>
    dz.addEventListener(ev, (e) => {
      e.preventDefault()
      dz.classList.remove("dragover")
    }),
  )
  dz.addEventListener("drop", (e) => handleFiles(e.dataTransfer.files))
  dz.addEventListener("click", () => fileInput.click())

  // Lightbox
  el("lb-close").addEventListener("click", closeLightbox)
  el("lb-next").addEventListener("click", nextImage)
  el("lb-prev").addEventListener("click", prevImage)
  el("lightbox").addEventListener("click", (e) => {
    if (e.target === el("lightbox")) closeLightbox()
  })
}

function start() {
  initSupabase()

  if (!configOK) {
    el("config-warning").classList.remove("hidden")
    el("app").classList.add("hidden")
    return
  }

  el("config-warning").classList.add("hidden")
  el("app").classList.remove("hidden")
  bindEvents()
  loadFolders()
}

document.addEventListener("DOMContentLoaded", start)
