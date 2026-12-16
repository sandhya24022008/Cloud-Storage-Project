// Firebase Web SDK (modular browser imports)
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getAuth, signInAnonymously, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { getFirestore, collection, addDoc, deleteDoc, doc, onSnapshot, query, orderBy, serverTimestamp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
import { getStorage, ref, uploadBytes, getDownloadURL, deleteObject } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-storage.js";

// 1) Replace these values with your Firebase project's web app configuration.
const firebaseConfig = {
  apiKey: "PASTE_YOUR_API_KEY",
  authDomain: "PASTE_YOUR_PROJECT_ID.firebaseapp.com",
  projectId: "PASTE_YOUR_PROJECT_ID",
  storageBucket: "PASTE_YOUR_STORAGE_BUCKET",
  messagingSenderId: "PASTE_YOUR_MESSAGING_SENDER_ID",
  appId: "PASTE_YOUR_APP_ID"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);

const fileInput = document.getElementById("file-input");
const chooseBtn = document.getElementById("choose-files-btn");
const topUploadBtn = document.getElementById("top-upload-btn");
const dropZone = document.getElementById("drop-zone");
const fileList = document.getElementById("file-list");
const searchInput = document.getElementById("search-input");
const toast = document.getElementById("toast");
let currentUser = null;
let allFiles = [];
let unsubscribeFiles = null;
const MAX_FILE_SIZE = 20 * 1024 * 1024;

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("show"), 3200);
}
function formatBytes(bytes) {
  if (!bytes) return "0 Bytes";
  const units = ["Bytes", "KB", "MB", "GB"];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), 3);
  return `${(bytes / Math.pow(1024, index)).toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
}
function fileIcon(type = "") {
  if (type.startsWith("image/")) return "▧";
  if (type.includes("pdf")) return "▤";
  if (type.includes("word") || type.includes("document")) return "W";
  if (type.includes("sheet") || type.includes("excel")) return "▦";
  if (type.startsWith("video/")) return "▶";
  return "▧";
}
function safeText(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
}
function renderFiles() {
  const term = searchInput.value.trim().toLowerCase();
  const filtered = allFiles.filter(file => file.name.toLowerCase().includes(term));
  document.getElementById("total-files").textContent = allFiles.length;
  document.getElementById("file-count").textContent = allFiles.length;
  document.getElementById("storage-used").textContent = formatBytes(allFiles.reduce((sum, file) => sum + (Number(file.size) || 0), 0));

  if (!filtered.length) {
    fileList.innerHTML = `<tr><td colspan="5" class="empty-state">${allFiles.length ? "No matching files found." : "No files yet. Upload your first file above!"}</td></tr>`;
    return;
  }
  fileList.innerHTML = filtered.map(file => {
    const date = file.createdAt?.toDate ? file.createdAt.toDate().toLocaleDateString() : "Recently";
    return `<tr>
      <td><div class="file-name"><span class="file-icon">${fileIcon(file.contentType)}</span>${safeText(file.name)}</div></td>
      <td>${safeText(file.contentType || "Unknown")}</td>
      <td>${formatBytes(Number(file.size) || 0)}</td>
      <td>${date}</td>
      <td><button class="action-btn" data-download="${safeText(file.id)}">Download</button><button class="action-btn delete-btn" data-delete="${safeText(file.id)}">Delete</button></td>
    </tr>`;
  }).join("");
}

async function uploadFiles(fileCollection) {
  if (!currentUser) return showToast("Please wait while your cloud account connects.");
  const files = Array.from(fileCollection);
  for (const file of files) {
    if (file.size > MAX_FILE_SIZE) {
      showToast(`${file.name} is larger than 20 MB. Skipped.`);
      continue;
    }
    const progressWrap = document.getElementById("upload-progress-wrap");
    const progressText = document.getElementById("progress-text");
    const progressPercent = document.getElementById("progress-percent");
    const progressBar = document.getElementById("progress-bar");
    progressWrap.hidden = false;
    progressText.textContent = `Uploading ${file.name}`;
    progressPercent.textContent = "0%";
    progressBar.style.width = "0%";
    try {
      const cleanName = file.name.replace(/[\/\\]/g, "_");
      const storagePath = `users/${currentUser.uid}/${crypto.randomUUID()}-${cleanName}`;
      const storageRef = ref(storage, storagePath);
      await uploadBytes(storageRef, file, { contentType: file.type || "application/octet-stream" });
      const downloadURL = await getDownloadURL(storageRef);
      await addDoc(collection(db, "users", currentUser.uid, "files"), {
        name: file.name,
        size: file.size,
        contentType: file.type || "application/octet-stream",
        storagePath,
        downloadURL,
        createdAt: serverTimestamp()
      });
      progressPercent.textContent = "100%";
      progressBar.style.width = "100%";
      showToast(`${file.name} uploaded successfully.`);
    } catch (error) {
      console.error(error);
      showToast(`Upload failed: ${error.message}`);
    }
  }
  setTimeout(() => { document.getElementById("upload-progress-wrap").hidden = true; }, 1200);
  fileInput.value = "";
}

async function deleteFile(fileId) {
  const file = allFiles.find(item => item.id === fileId);
  if (!file || !confirm(`Delete "${file.name}"? This cannot be undone.`)) return;
  try {
    await deleteObject(ref(storage, file.storagePath));
    await deleteDoc(doc(db, "users", currentUser.uid, "files", fileId));
    showToast("File deleted.");
  } catch (error) {
    console.error(error);
    showToast(`Delete failed: ${error.message}`);
  }
}

async function downloadFile(fileId) {
  const file = allFiles.find(item => item.id === fileId);
  if (!file) return;
  try {
    const url = await getDownloadURL(ref(storage, file.storagePath));
    const link = document.createElement("a");
    link.href = url;
    link.download = file.name;
    document.body.appendChild(link);
    link.click();
    link.remove();
  } catch (error) {
    console.error(error);
    showToast(`Download failed: ${error.message}`);
  }
}

chooseBtn.addEventListener("click", () => fileInput.click());
topUploadBtn.addEventListener("click", () => fileInput.click());
fileInput.addEventListener("change", event => uploadFiles(event.target.files));
searchInput.addEventListener("input", renderFiles);
fileList.addEventListener("click", event => {
  const downloadId = event.target.dataset.download;
  const deleteId = event.target.dataset.delete;
  if (downloadId) downloadFile(downloadId);
  if (deleteId) deleteFile(deleteId);
});

["dragenter", "dragover"].forEach(type => dropZone.addEventListener(type, event => {
  event.preventDefault(); dropZone.classList.add("drag-active");
}));
["dragleave", "drop"].forEach(type => dropZone.addEventListener(type, event => {
  event.preventDefault(); dropZone.classList.remove("drag-active");
}));
dropZone.addEventListener("drop", event => uploadFiles(event.dataTransfer.files));

onAuthStateChanged(auth, async user => {
  if (user) {
    currentUser = user;
    document.getElementById("user-status").textContent = "Secure session active";
    if (unsubscribeFiles) unsubscribeFiles();
    const filesQuery = query(collection(db, "users", user.uid, "files"), orderBy("createdAt", "desc"));
    unsubscribeFiles = onSnapshot(filesQuery, snapshot => {
      allFiles = snapshot.docs.map(item => ({ id: item.id, ...item.data() }));
      renderFiles();
    }, error => {
      console.error(error);
      showToast(`Could not load files: ${error.message}`);
    });
  } else {
    try { await signInAnonymously(auth); }
    catch (error) {
      console.error(error);
      document.getElementById("user-status").textContent = "Connection failed";
      showToast(`Firebase sign-in failed: ${error.message}`);
    }
  }
});
