const $=id=>document.getElementById(id),statusEl=$("status"),resultEl=$("result"),messageEl=$("message"),imageEl=$("image");
imageEl.addEventListener("change",()=>{const f=imageEl.files?.[0];$("preview").textContent=f?("เลือกไฟล์: "+f.name+" ("+Math.round(f.size/1024)+" KB)"):"";});
async function getManagerTab(){
 const tabs=await chrome.tabs.query({});
 const matches=tabs.filter(t=>{try{return t.url&&new URL(t.url).hostname==="manager.line.biz";}catch{return false;}});
 matches.sort((a,b)=>Number(Boolean(b.active))-Number(Boolean(a.active)));
 if(matches.length)return matches[0];
 const [active]=await chrome.tabs.query({active:true,lastFocusedWindow:true});
 const where=active?.url||"ไม่สามารถอ่าน URL ของแท็บปัจจุบันได้";
 throw new Error("ไม่พบแท็บ LINE OA Manager ใน Chrome\nแท็บที่เปิดอยู่: "+where+"\nกรุณาเปิด https://manager.line.biz/ ใน Chrome โปรไฟล์เดียวกับส่วนขยาย แล้วกดตรวจสอบอีกครั้ง");
}
async function sendToPage(payload){
 const tab=await getManagerTab();
 try{
  // Inject on demand so this also works when the LINE OA tab was already open
  // before the extension was installed or reloaded.
  await chrome.scripting.executeScript({target:{tabId:tab.id},files:["content.js"]});
  return await chrome.tabs.sendMessage(tab.id,payload);
 }catch(e){
  throw new Error("เชื่อมต่อหน้า LINE OA ไม่สำเร็จ: "+String(e)+"\nโปรดตรวจว่า URL เป็น https://manager.line.biz/ และปิด-เปิดแท็บ LINE OA ใหม่ หากยังไม่ได้ให้ส่ง URL ของแท็บนี้มาเพื่อตรวจสอบ");
 }
}
$("inspect").addEventListener("click",async()=>{try{statusEl.textContent="กำลังตรวจสอบ...";const r=await sendToPage({type:"LINE_OA_INSPECT"});if(!r?.ok)throw new Error(r?.error||"ตรวจสอบไม่ได้");resultEl.textContent=JSON.stringify(r.report,null,2);statusEl.textContent="ตรวจสอบหน้าแชตแล้ว";}catch(e){statusEl.textContent="ตรวจสอบไม่สำเร็จ";resultEl.textContent=String(e);}});
$("send").addEventListener("click",async()=>{const text=messageEl.value.trim(),file=imageEl.files?.[0];if(!text&&!file){statusEl.textContent="กรุณากรอกข้อความหรือเลือกรูป";return;}if(file&&file.size>8*1024*1024){statusEl.textContent="รูปภาพต้องมีขนาดไม่เกิน 8MB";return;}try{statusEl.textContent="กำลังเตรียมข้อมูลในแชต...";let image=null;if(file){const url=await new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=no;r.readAsDataURL(file);});image={name:file.name,type:file.type,data:String(url).split(",")[1]};}const p=await sendToPage({type:"LINE_OA_PREPARE",text,image});if(!p?.ok)throw new Error(p?.error||"เตรียมข้อมูลไม่สำเร็จ");resultEl.textContent=JSON.stringify(p.diagnostics,null,2);const ok=confirm("โปรดตรวจสอบชื่อผู้รับบนหน้า LINE OA ให้ถูกต้อง\n\n"+(text?"ข้อความ: "+text+"\n":"")+(file?"รูปภาพ: "+file.name+"\n":"")+"\nกด OK เพื่อคลิกปุ่มส่งในแชตที่เปิดอยู่");if(!ok){statusEl.textContent="ยกเลิกแล้ว — ยังไม่ได้กดส่ง";return;}statusEl.textContent="กำลังส่ง...";const r=await sendToPage({type:"LINE_OA_SEND",confirmed:true});if(!r?.ok)throw new Error(r?.error||"ส่งไม่สำเร็จ");statusEl.textContent=r.message;resultEl.textContent+="\n\n"+r.message;}catch(e){statusEl.textContent="หยุดการส่ง";resultEl.textContent=String(e);}});
