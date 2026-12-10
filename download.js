'use strict';
(() => {
  const service = 'https://aiwvnhdwnglvkvqtjtck.supabase.co';
  const key = 'sb_publishable_nTTxd0BrQw7Q10yZE5CqBA_XKEN7yjD';
  const link = document.getElementById('download-release');
  const info = document.getElementById('download-info');
  const checksum = document.getElementById('checksum');
  const launcherHash = checksum.textContent.trim();
  let busy = false;
  async function latest() {
    const response = await fetch(service + '/rest/v1/sift_releases?select=version,sha256,bytes&order=version_parts.desc&limit=1',
      {headers:{apikey:key},cache:'no-store',signal:AbortSignal.timeout(8000)});
    if (!response.ok) throw Error('Release service unavailable');
    const [r] = await response.json();
    if (!r || !/^(0|[1-9]\d{0,3})(\.(0|[1-9]\d{0,3})){2}$/.test(r.version) ||
        !/^[a-f0-9]{64}$/.test(r.sha256) || !Number.isInteger(r.bytes) || r.bytes<1024 || r.bytes>52428800) throw Error('Invalid release');
    return r;
  }
  async function hash(data) {
    return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),b=>b.toString(16).padStart(2,'0')).join('');
  }
  async function getFile(url, expectedHash, expectedLength) {
    const response = await fetch(url,{cache:'no-cache',signal:AbortSignal.timeout(120000)});
    if (!response.ok) throw Error('Download failed');
    const bytes = await response.arrayBuffer();
    if ((expectedLength && bytes.byteLength!==expectedLength) || await hash(bytes)!==expectedHash) throw Error('File verification failed');
    return bytes;
  }
  async function refresh() {
    if (busy) return;
    try {
      const r = await latest();
      if (!busy) link.textContent='Download Sift '+r.version+' for Windows';
    } catch { /* The ordinary download link remains usable. */ }
  }
  link.addEventListener('click',async e=>{
    if (!window.crypto?.subtle || !window.AbortSignal?.timeout) return;
    e.preventDefault(); if(busy)return;
    busy=true; link.setAttribute('aria-busy','true');
    try {
      info.textContent='Checking the latest release…';
      const r = await latest();
      info.textContent='Preparing Sift '+r.version+'…';
      const [launcher,native] = await Promise.all([
        getFile('Sift-Start.exe',launcherHash),
        getFile(service+'/storage/v1/object/public/sift-releases/'+r.sha256+'.exe',r.sha256,r.bytes)
      ]);
      const metadata=new TextEncoder().encode(JSON.stringify({version:r.version,sha256:r.sha256,bytes:r.bytes}));
      const footer=new Uint8Array(12);
      new DataView(footer.buffer).setUint32(0,metadata.length,true);
      footer.set(new TextEncoder().encode('SIFTBND1'),4);
      const file=new Blob([launcher,native,metadata,footer],{type:'application/octet-stream'});
      const digest=await hash(await file.arrayBuffer());
      const name='Sift-'+r.version+'.exe', url=URL.createObjectURL(file);
      const save=document.createElement('a'); save.href=url; save.download=name;
      document.body.append(save); save.click(); save.remove();
      setTimeout(()=>URL.revokeObjectURL(url),120000);
      checksum.textContent=digest; info.textContent='Prepared '+name+'. Its SHA-256 checksum is below.';
      link.textContent='Download Sift '+r.version+' for Windows';
    } catch {
      checksum.textContent=launcherHash;
      info.replaceChildren('Could not prepare the release. ');
      const fallback=document.createElement('a');fallback.href='Sift-Start.exe';fallback.download='Sift-Start.exe';fallback.textContent='Download the launcher';info.append(fallback,' to get the latest version at startup.');
    } finally {busy=false;link.removeAttribute('aria-busy');}
  });
  refresh();
  setInterval(()=>{if(!document.hidden)refresh()},30000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
})();
