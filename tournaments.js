// tournaments.js
import { db, storage } from "./firebase.js";
import { 
  doc, 
  getDoc, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  collection, 
  serverTimestamp 
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";
import { 
  ref, 
  uploadBytes, 
  getDownloadURL 
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-storage.js";
import { currentAdminRole } from "./auth.js";

// Layout form display controls
window.toggleTournamentForm = function(open) {
  const container = document.getElementById('tourn-form-container');
  if (open) {
    container.classList.remove('hidden');
    container.scrollIntoView({ behavior: 'smooth' });
  } else {
    container.classList.add('hidden');
    document.getElementById('tournament-crud-form').reset();
    document.getElementById('tourn-id').value = '';
    document.getElementById('tourn-form-title').innerText = "Deploy New Tournament";
  }
};

// Add or Update tournament deployment data
document.getElementById('tournament-crud-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = document.getElementById('tourn-save-btn');
  const originalHtml = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Saving...`;

  try {
    const tId = document.getElementById('tourn-id').value;
    const file = document.getElementById('tourn-image-file').files[0];
    let imgUrl = document.getElementById('tourn-image').value;

    if (file) {
      const storageRef = ref(storage, `tournament_banners/${Date.now()}_${file.name}`);
      const snap = await uploadBytes(storageRef, file);
      imgUrl = await getDownloadURL(snap.ref);
    }

    const payload = {
      title: document.getElementById('tourn-title').value,
      game: document.getElementById('tourn-game').value,
      mode: document.getElementById('tourn-mode').value,
      map: document.getElementById('tourn-map').value,
      entryFee: Number(document.getElementById('tourn-entry-fee').value),
      prizePool: Number(document.getElementById('tourn-prize-pool').value),
      perKill: Number(document.getElementById('tourn-per-kill').value || 0),
      totalSlots: Number(document.getElementById('tourn-total-slots').value || 100),
      date: document.getElementById('tourn-date').value,
      time: document.getElementById('tourn-time').value,
      status: document.getElementById('tourn-status').value,
      description: document.getElementById('tourn-desc').value,
      banner: imgUrl,
      roomId: document.getElementById('tourn-room-id').value,
      roomPass: document.getElementById('tourn-room-pass').value,
      roomVisibility: document.getElementById('tourn-room-visibility')?.value || "hidden",
      winner: document.getElementById('tourn-winner')?.value || "",
      updatedAt: serverTimestamp()
    };

    if (tId) {
      await updateDoc(doc(db, "tournaments", tId), payload);
      window.showToast("Tournament updated successfully.", "success");
    } else {
      payload.createdAt = serverTimestamp();
      payload.joinedCount = 0;
      await addDoc(collection(db, "tournaments"), payload);
      window.showToast("Tournament created successfully.", "success");
    }
    window.toggleTournamentForm(false);
  } catch (error) {
    window.showToast("Save failed: " + error.message, "error");
  } finally {
    btn.disabled = false;
    btn.innerHTML = originalHtml;
  }
});

// Load tournament values to inputs for modification
window.editTournament = async function(id) {
  try {
    const docSnap = await getDoc(doc(db, "tournaments", id));
    if (docSnap.exists()) {
      const t = docSnap.data();
      document.getElementById('tourn-id').value = id;
      document.getElementById('tourn-title').value = t.title || "";
      document.getElementById('tourn-game').value = t.game || "";
      document.getElementById('tourn-mode').value = t.mode || "Solo";
      document.getElementById('tourn-map').value = t.map || "";
      document.getElementById('tourn-total-slots').value = t.totalSlots || 100;
      document.getElementById('tourn-entry-fee').value = t.entryFee || 0;
      document.getElementById('tourn-prize-pool').value = t.prizePool || 0;
      document.getElementById('tourn-per-kill').value = t.perKill || 0;
      document.getElementById('tourn-date').value = t.date || "";
      document.getElementById('tourn-time').value = t.time || "";
      document.getElementById('tourn-status').value = t.status || "active";
      document.getElementById('tourn-image').value = t.banner || "";
      document.getElementById('tourn-desc').value = t.description || "";
      document.getElementById('tourn-room-id').value = t.roomId || "";
      document.getElementById('tourn-room-pass').value = t.roomPass || "";
      
      const visibilityEl = document.getElementById('tourn-room-visibility');
      if (visibilityEl) visibilityEl.value = t.roomVisibility || "hidden";
      
      const winnerEl = document.getElementById('tourn-winner');
      if (winnerEl) winnerEl.value = t.winner || "";

      document.getElementById('tourn-form-title').innerText = "Edit Arena: " + t.title;
      window.toggleTournamentForm(true);
    }
  } catch (e) { 
    window.showToast("Error loading tournament", "error"); 
  }
};

// Transition tournament status to active
window.publishTournament = async function(id) {
  if (confirm("Publish this tournament? Status will change to Active and will be visible to users.")) {
    try {
      await updateDoc(doc(db, "tournaments", id), { 
        status: "active",
        updatedAt: serverTimestamp()
      });
      window.showToast("Tournament Published!", "success");
    } catch(e) {
      window.showToast("Failed to publish: " + e.message, "error");
    }
  }
};

// Unpublish dynamic tournament (Hide from users feed)
window.unpublishTournament = async function(id) {
  if (confirm("Unpublish this tournament? It will be hidden from public user views.")) {
    try {
      await updateDoc(doc(db, "tournaments", id), { 
        status: "hidden",
        updatedAt: serverTimestamp()
      });
      window.showToast("Tournament Unpublished successfully.", "success");
    } catch (e) {
      window.showToast("Failed to unpublish: " + e.message, "error");
    }
  }
};

// Deconstruct and remove tournament document
window.deleteTournament = async function(id) {
  if (currentAdminRole !== "super_admin") {
    window.showToast("Denied! Super Admins only.", "warning");
    return;
  }
  
  if (confirm("Confirm DELETION of arena? This cannot be undone.")) {
    try {
      await deleteDoc(doc(db, "tournaments", id));
      window.showToast("Arena deleted.", "success");
    } catch (error) {
      window.showToast("Deletion failed: " + error.message, "error");
    }
  }
};

// UPGRADE REQUIRED: Cancel tournament
window.cancelTournament = async function(id) {
  if (confirm("Cancel this tournament? The status will update to Cancelled.")) {
    try {
      await updateDoc(doc(db, "tournaments", id), { 
        status: "cancelled",
        updatedAt: serverTimestamp()
      });
      window.showToast("Tournament status updated to Cancelled.", "success");
    } catch (e) {
      window.showToast("Failed to cancel: " + e.message, "error");
    }
  }
};

// UPGRADE REQUIRED: Complete tournament
window.completeTournament = async function(id) {
  if (confirm("Mark this tournament as Completed?")) {
    try {
      await updateDoc(doc(db, "tournaments", id), { 
        status: "completed",
        updatedAt: serverTimestamp()
      });
      window.showToast("Tournament marked as Completed.", "success");
    } catch (e) {
      window.showToast("Failed to complete: " + e.message, "error");
    }
  }
};

// UPGRADE REQUIRED: Duplicate tournament
window.duplicateTournament = async function(id) {
  if (!confirm("Are you sure you want to duplicate this tournament? Detailed parameters except joined counts and room details will be cloned as a hidden draft.")) return;
  try {
    const snap = await getDoc(doc(db, "tournaments", id));
    if (snap.exists()) {
      const source = snap.data();
      const duplicateData = {
        title: `${source.title || ""} (Copy)`,
        game: source.game || "",
        mode: source.mode || "Solo",
        map: source.map || "",
        entryFee: Number(source.entryFee || 0),
        prizePool: Number(source.prizePool || 0),
        perKill: Number(source.perKill || 0),
        totalSlots: Number(source.totalSlots || 100),
        date: source.date || "",
        time: source.time || "",
        status: "hidden", // duplicate as draft
        description: source.description || "",
        banner: source.banner || "",
        joinedCount: 0,
        roomId: "",
        roomPass: "",
        roomVisibility: "hidden",
        winner: "",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };
      await addDoc(collection(db, "tournaments"), duplicateData);
      window.showToast("Tournament cloned as draft draft successfully!", "success");
    } else {
      window.showToast("Source tournament not found.", "error");
    }
  } catch (e) {
    window.showToast("Duplication failed: " + e.message, "error");
  }
};

// UPGRADE REQUIRED: Expose specific Room details visibility controllers
window.publishRoom = async function(id) {
  try {
    await updateDoc(doc(db, "tournaments", id), { 
      roomVisibility: "published",
      updatedAt: serverTimestamp()
    });
    window.showToast("Room parameters published successfully!", "success");
  } catch (e) {
    window.showToast("Publish failed: " + e.message, "error");
  }
};

window.hideRoom = async function(id) {
  try {
    await updateDoc(doc(db, "tournaments", id), { 
      roomVisibility: "hidden",
      updatedAt: serverTimestamp()
    });
    window.showToast("Room parameters hidden from players.", "success");
  } catch (e) {
    window.showToast("Hide failed: " + e.message, "error");
  }
};