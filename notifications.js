// notifications.js
import { db } from "./firebase.js";
import { 
  collection, 
  addDoc, 
  doc, 
  getDoc, 
  serverTimestamp,
  Timestamp 
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

// Event listener for dispatching notification broadcasts
document.getElementById('broadcast-notif-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  
  const type = document.getElementById('notif-type').value;
  const targetUser = document.getElementById('notif-target-user').value.trim();
  const title = document.getElementById('notif-title').value;
  const message = document.getElementById('notif-message').value;
  const submitBtn = document.getElementById('notif-submit-btn');

  // REQUIRED UPGRADE: Scheduled Notifications inputs validation
  const dispatchMode = document.getElementById('notif-dispatch-mode')?.value || 'now';
  const scheduledTimeInput = document.getElementById('notif-scheduled-time')?.value || '';

  if (!title || !message) {
    window.showToast("Title and message body are required.", "warning");
    return;
  }

  const originalHtml = submitBtn.innerHTML;
  submitBtn.disabled = true;
  submitBtn.innerHTML = `<i class="fa-solid fa-spinner fa-spin mr-2"></i> Deploying...`;

  try {
    // REQUIRED UPGRADE: Target Notifications Validation
    if (targetUser) {
      const userRef = doc(db, "users", targetUser);
      const userSnap = await getDoc(userRef);
      if (!userSnap.exists()) {
        window.showToast("Target User UID not found in database registry.", "error");
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalHtml;
        return;
      }
    }

    let scheduledDate = null;
    if (dispatchMode === 'scheduled') {
      if (!scheduledTimeInput) {
        window.showToast("Please specify a release date and time.", "warning");
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalHtml;
        return;
      }
      scheduledDate = new Date(scheduledTimeInput);
      if (scheduledDate <= new Date()) {
        window.showToast("Scheduled release time must be set in the future.", "warning");
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalHtml;
        return;
      }
    }

    // Generate and write notification record to collection
    await addDoc(collection(db, "notifications"), {
      type: type,
      targetUser: targetUser || "all",
      title: title,
      message: message,
      dispatchMode: dispatchMode,
      scheduledFor: scheduledDate ? Timestamp.fromDate(scheduledDate) : null,
      createdAt: serverTimestamp(),
      read: false
    });

    if (dispatchMode === 'scheduled') {
      window.showToast(`Broadcast successfully scheduled for ${scheduledDate.toLocaleString()}`, "success");
    } else {
      window.showToast("Broadcast message successfully deployed to players.", "success");
    }
    
    document.getElementById('broadcast-notif-form').reset();
    if (typeof window.toggleNotifScheduleInput === 'function') {
      window.toggleNotifScheduleInput('now');
    }
    const dispatchSelect = document.getElementById('notif-dispatch-mode');
    if (dispatchSelect) dispatchSelect.value = 'now';

  } catch (error) {
    window.showToast("Broadcast deployment failed: " + error.message, "error");
  } finally {
    submitBtn.disabled = false;
    submitBtn.innerHTML = originalHtml;
  }
});