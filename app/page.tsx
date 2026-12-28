'use client';

import { ChangeEvent, useEffect, useMemo, useRef, useState } from 'react';
import { DraftItem, deleteDraft, getDrafts, replaceAllDrafts, saveDraft } from '@/lib/db';

const makeItem = (): DraftItem => {
  const now = Date.now();
  return { id: crypto.randomUUID(), text: '', createdAt: now, updatedAt: now };
};
const LINE_URL = 'https://manager.line.biz/';

export default function Home() {
  const [items, setItems] = useState<DraftItem[]>([]);
  const [activeId, setActiveId] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [notice, setNotice] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const active = items.find((item) => item.id === activeId) ?? null;
  const totalImages = useMemo(() => items.filter((item) => item.imageData).length, [items]);

  useEffect(() => {
    getDrafts().then((saved) => {
      const initial = saved.length ? saved : [makeItem()];
      setItems(initial);
      setActiveId(initial[0].id);
      setLoaded(true);
    }).catch(() => { setItems([makeItem()]); setLoaded(true); });
  }, []);

  async function persist(next: DraftItem[]) {
    setItems(next);
    const changed = next.find((item) => item.id === activeId);
    if (changed) await saveDraft(changed);
  }

  function updateActive(patch: Partial<DraftItem>) {
    if (!active) return;
    const updated = { ...active, ...patch, updatedAt: Date.now() };
    const next = items.map((item) => item.id === active.id ? updated : item);
    setItems(next);
    void saveDraft(updated);
  }

  async function addItem() {
    const item = makeItem();
    const next = [...items, item];
    setItems(next); setActiveId(item.id); await saveDraft(item);
  }

  async function removeActive() {
    if (!active) return;
    if (!window.confirm('ต้องการลบรายการนี้ใช่หรือไม่?')) return;
    const next = items.filter((item) => item.id !== active.id);
    await deleteDraft(active.id);
    if (!next.length) { const fresh = makeItem(); next.push(fresh); await saveDraft(fresh); }
    setItems(next); setActiveId(next[0].id);
  }

  async function moveActive(direction: -1 | 1) {
    if (!active) return;
    const index = items.findIndex((item) => item.id === active.id);
    const target = index + direction;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    [next[index], next[target]] = [next[target], next[index]];
    setItems(next);
    await replaceAllDrafts(next);
  }

  async function attachImage(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !active) return;
    if (!file.type.startsWith('image/')) { setNotice('กรุณาเลือกไฟล์รูปภาพเท่านั้น'); return; }
    if (file.size > 8 * 1024 * 1024) { setNotice('รูปภาพต้องมีขนาดไม่เกิน 8 MB'); return; }
    const reader = new FileReader();
    reader.onload = () => updateActive({ imageName: file.name, imageType: file.type, imageData: String(reader.result) });
    reader.readAsDataURL(file);
  }

  async function copyText() {
    if (!active?.text) { setNotice('ยังไม่มีข้อความให้คัดลอก'); return; }
    await navigator.clipboard.writeText(active.text);
    setNotice('คัดลอกข้อความแล้ว');
  }

  async function copyImage() {
    if (!active?.imageData) { setNotice('รายการนี้ยังไม่มีรูปภาพ'); return; }
    try {
      if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined') throw new Error('Clipboard image is not supported');
      const blob = await (await fetch(active.imageData)).blob();
      await navigator.clipboard.write([new ClipboardItem({ [blob.type]: blob })]);
      setNotice('คัดลอกรูปภาพแล้ว · ไปที่ช่องข้อความใน LINE OA Manager แล้วกด Ctrl+V เพื่อวางรูป');
    } catch {
      downloadImage();
      setNotice('เบราว์เซอร์ไม่อนุญาตให้คัดลอกรูปภาพ จึงดาวน์โหลดไฟล์แทน กรุณาแนบไฟล์ใน LINE OA Manager');
    }
  }

  async function prepareAndOpenLine() {
    if (!active) return;
    // Open the manager directly from the click event so popup blockers are less likely to block it.
    window.open(LINE_URL, '_blank', 'noopener,noreferrer');
    if (active.text.trim()) {
      try {
        await navigator.clipboard.writeText(active.text);
        setNotice(active.imageData
          ? 'เปิด LINE OA Manager แล้ว · คัดลอกข้อความแล้ว เลือกแชทและกด Ctrl+V จากนั้นกด “คัดลอกรูปภาพ” เพื่อวางรูป'
          : 'เปิด LINE OA Manager แล้ว · คัดลอกข้อความแล้ว เลือกแชทและกด Ctrl+V');
      } catch {
        setNotice('เปิด LINE OA Manager แล้ว แต่คัดลอกข้อความไม่สำเร็จ กรุณากด “คัดลอกข้อความ” อีกครั้ง');
      }
    } else if (active.imageData) {
      setNotice('เปิด LINE OA Manager แล้ว · เลือกแชท จากนั้นกด “คัดลอกรูปภาพ” เพื่อวางรูปในช่องข้อความ');
    } else {
      setNotice('รายการนี้ยังไม่มีข้อความหรือรูปภาพ');
    }
  }

  function exportBackup() {
    const blob = new Blob([JSON.stringify({ app: 'sendmessagelineoa', version: 1, exportedAt: new Date().toISOString(), items }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `line-oa-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click(); URL.revokeObjectURL(url);
  }

  async function importBackup(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]; event.target.value = '';
    if (!file) return;
    try {
      const parsed: unknown = JSON.parse(await file.text());
      if (!parsed || typeof parsed !== 'object' || !('items' in parsed) || !Array.isArray((parsed as {items: unknown}).items)) throw new Error('รูปแบบไม่ถูกต้อง');
      const imported = (parsed as {items: DraftItem[]}).items;
      const valid = imported.every((x) => x && typeof x.id === 'string' && typeof x.text === 'string' && typeof x.createdAt === 'number' && typeof x.updatedAt === 'number');
      if (!valid) throw new Error('ข้อมูลในไฟล์ไม่ถูกต้อง');
      if (!window.confirm(`นำเข้า ${imported.length} รายการ และแทนที่ข้อมูลเดิมทั้งหมดหรือไม่?`)) return;
      await replaceAllDrafts(imported); const next = imported.length ? imported : [makeItem()];
      if (!imported.length) await replaceAllDrafts(next);
      setItems(next); setActiveId(next[0].id); setNotice('นำเข้าข้อมูลสำเร็จ');
    } catch { setNotice('ไม่สามารถนำเข้าไฟล์นี้ได้ กรุณาตรวจสอบไฟล์ JSON'); }
  }

  function downloadImage() {
    if (!active?.imageData) return;
    const a = document.createElement('a'); a.href = active.imageData; a.download = active.imageName || 'line-image'; a.click();
  }

  if (!loaded) return <main className="loading">กำลังโหลดข้อมูลในเบราว์เซอร์…</main>;

  return <main className="shell">
    <header className="topbar">
      <a className="brand" href="#home"><span className="brand-icon">L</span><span><b>LINE OA</b><small>MESSAGE PREPARER</small></span></a>
      <div className="top-actions"><button className="btn btn-light" onClick={exportBackup}>↓ สำรองข้อมูล</button><label className="btn btn-light file-label">↑ นำเข้า JSON<input type="file" accept="application/json,.json" onChange={importBackup} hidden /></label><a className="btn btn-green" href={LINE_URL} target="_blank" rel="noreferrer">เปิด LINE OA Manager ↗</a></div>
    </header>

    <section className="intro"><div><div className="eyebrow">เครื่องมือเตรียมข้อความก่อนส่ง</div><h1>จัดชุดข้อความ <span>ส่ง LINE OA</span></h1><p>เตรียมข้อความและรูปภาพ แล้วคัดลอกไปวางใน LINE OA Manager ด้วยตนเอง</p></div><div className="stats"><div><b>{items.length}</b><small>ข้อความทั้งหมด</small></div><div><b>{totalImages}</b><small>รูปภาพแนบ</small></div></div></section>

    <div className="notice"><span>ⓘ</span> เครื่องมือนี้ไม่ส่งข้อความอัตโนมัติ และไม่เชื่อมต่อ LINE Messaging API — คุณเป็นผู้เลือกแชทและกดส่งใน LINE OA Manager เอง</div>

    <section className="workspace">
      <aside className="sidebar"><div className="side-head"><div><b>รายการข้อความ</b><small>หนึ่งรายการต่อหนึ่งข้อความ/รูป</small></div><button className="add-btn" onClick={addItem}>＋ เพิ่ม</button></div>
        <div className="draft-list">{items.map((item, index) => <button key={item.id} className={`draft ${activeId === item.id ? 'selected' : ''}`} onClick={() => setActiveId(item.id)}><span className="draft-num">{String(index + 1).padStart(2, '0')}</span><span className="draft-info"><b>{item.text.trim().split('\n')[0] || 'ข้อความใหม่'}</b><small>{item.imageData ? '▧ มีรูปภาพแนบ' : 'ข้อความ'} · {item.text.length} ตัวอักษร</small></span><span className="draft-arrow">›</span></button>)}</div>
        <div className="side-foot">ข้อมูลบันทึกในเบราว์เซอร์เครื่องนี้เท่านั้น</div>
      </aside>

      <section className="editor"><div className="editor-head"><div><div className="eyebrow">EDIT MESSAGE</div><h2>แก้ไขรายการที่ {String(items.findIndex((x) => x.id === activeId) + 1).padStart(2, '0')}</h2></div><div className="reorder"><button title="เลื่อนขึ้น" onClick={() => void moveActive(-1)}>↑</button><button title="เลื่อนลง" onClick={() => void moveActive(1)}>↓</button><button className="delete-btn" title="ลบรายการ" onClick={removeActive}>ลบ</button></div></div>
        <label className="field-label" htmlFor="message">ข้อความของคุณ</label><textarea id="message" value={active?.text ?? ''} onChange={(e) => updateActive({ text: e.target.value })} placeholder="พิมพ์ข้อความที่ต้องการส่งใน LINE OA…" rows={9} /><div className="field-meta"><span>รองรับการขึ้นบรรทัดใหม่และ Emoji</span><span>{active?.text.length ?? 0} ตัวอักษร</span></div>
        <div className="image-section"><div className="image-title"><div><b>รูปภาพประกอบ</b><small>แนบรูปภาพได้ 1 รูปต่อรายการ (สูงสุด 8 MB)</small></div><button className="btn btn-light" onClick={() => fileRef.current?.click()}>＋ เลือกรูปภาพ</button><input ref={fileRef} type="file" accept="image/*" hidden onChange={attachImage} /></div>
          {active?.imageData ? <div className="image-preview"><img src={active.imageData} alt="ตัวอย่างรูปภาพแนบ"/><div className="image-detail"><b>{active.imageName}</b><small>พร้อมใช้งาน</small><div className="image-actions"><button onClick={downloadImage}>↓ ดาวน์โหลดรูป</button><button onClick={() => updateActive({ imageData: undefined, imageName: undefined, imageType: undefined })}>นำรูปออก</button></div></div></div> : <button className="dropzone" onClick={() => fileRef.current?.click()}><span>▧</span><b>คลิกเพื่อเลือกรูปภาพ</b><small>PNG, JPG, WEBP รองรับไฟล์ไม่เกิน 8 MB</small></button>}
        </div>
        <div className="editor-bottom"><div style={{display:'flex',gap:8,flexWrap:'wrap'}}><button className="btn btn-light" onClick={() => void copyText()}>▣ คัดลอกข้อความ</button><button className="btn btn-green" onClick={() => void prepareAndOpenLine()}>↗ เตรียมส่งรายการนี้</button></div><span>เลือกแชท วางข้อความ/รูป แล้วกดส่งเอง</span></div>
      </section>

      <aside className="guide"><div className="guide-icon">↗</div><h3>วิธีใช้งาน</h3><ol><li><b>เตรียมรายการ</b><span>เพิ่มข้อความและแนบรูปภาพตามลำดับที่ต้องการ</span></li><li><b>กดเตรียมส่งรายการนี้</b><span>ระบบจะเปิด LINE OA Manager คัดลอกข้อความไปยังคลิปบอร์ด</span></li><li><b>เลือกแชทและกดส่ง</b><span>เลือกแชท วางข้อความด้วย Ctrl+V แล้วกด “คัดลอกรูปภาพ” จากเว็บนี้เพื่อวางรูป (Ctrl+V) จากนั้นกดส่งเอง</span></li><li><b>เปลี่ยนแชท</b><span>หากต้องการส่งให้แชทอื่น ให้เปลี่ยนแชทและเริ่มชุดงานใหม่</span></li></ol><a className="btn btn-green guide-link" href={LINE_URL} target="_blank" rel="noreferrer">ไปที่ LINE OA Manager ↗</a><div className="privacy"><b>🔒 ความเป็นส่วนตัว</b><p>ข้อมูลและรูปภาพจัดเก็บใน IndexedDB บนเบราว์เซอร์ของคุณ ไม่มีการอัปโหลดไปยังฐานข้อมูลภายนอก</p></div></aside>
    </section>
    <footer>Send Message LINE OA <span>พัฒนาโดย: นายธีรพงศ์ พรหมวัง</span></footer>
    {notice && <div className="toast" role="status">{notice}<button onClick={() => setNotice('')}>×</button></div>}
  </main>;
}
