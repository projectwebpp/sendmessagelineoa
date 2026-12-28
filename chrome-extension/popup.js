const statusEl = document.getElementById("status");
const resultEl = document.getElementById("result");
const messageEl = document.getElementById("message");
const imageEl = document.getElementById("image");
const previewEl = document.getElementById("preview");
let lastReport = null;

imageEl.addEventListener("change", () => {
  const file = imageEl.files?.[0];
  previewEl.textContent = file ? `เลือกไฟล์: ${file.name} (${Math.round(file.size / 1024)} KB)` : "";
});

async function activeTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

document.getElementById("inspect").addEventListener("click", async () => {
  statusEl.textContent = "กำลังตรวจสอบหน้าเว็บ...";
  resultEl.textContent = "";
  try {
    const tab = await activeTab();
    if (!tab?.id || !tab.url?.startsWith("https://manager.line.biz/")) {
      statusEl.textContent = "กรุณาเปิดแท็บ LINE OA Manager ก่อน";
      resultEl.textContent = "ไปที่ https://manager.line.biz/ แล้วล็อกอิน จากนั้นเปิดส่วนขยายนี้อีกครั้ง";
      return;
    }
    const response = await chrome.tabs.sendMessage(tab.id, { type: "LINE_OA_INSPECT" });
    if (!response?.ok) throw new Error(response?.error || "ไม่สามารถอ่านหน้าเว็บได้");
    lastReport = response.report;
    statusEl.textContent = "ตรวจสอบสำเร็จ • พบองค์ประกอบ " + response.report.controls.length + " รายการ";
    resultEl.textContent = JSON.stringify(response.report, null, 2);
  } catch (error) {
    statusEl.textContent = "ยังเชื่อมต่อหน้าเว็บไม่ได้";
    resultEl.textContent = String(error) + "\nลองรีเฟรชหน้า LINE OA Manager แล้วกดตรวจสอบอีกครั้ง";
  }
});

document.getElementById("copy").addEventListener("click", async () => {
  if (!lastReport) {
    statusEl.textContent = "กรุณาตรวจสอบหน้าเว็บก่อน";
    return;
  }
  try {
    await navigator.clipboard.writeText(JSON.stringify(lastReport, null, 2));
    statusEl.textContent = "คัดลอกข้อมูลตรวจสอบแล้ว";
  } catch {
    statusEl.textContent = "คัดลอกไม่ได้ กรุณาเลือกข้อความในกรอบผลลัพธ์แล้วคัดลอก";
  }
});
