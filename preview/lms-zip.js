/* =============================================================================
   GLB-24 · Zip writer
   -----------------------------------------------------------------------------
   The other half of `GLB-22`, which reads zips. This one writes them, so
   "download this folder" can produce a real archive rather than a toast
   apologising for one.

   **Stored only — no compression.** `DecompressionStream` exists in browsers and
   `CompressionStream` does too, but deflate would make every entry async and buy
   nothing here: the payloads are HTML and already-compressed zips. A stored
   archive is a handful of headers around the bytes, and every unzipper reads it.

   CRC-32 is computed for real. It is tempting to write zeros — some tools accept
   them — but macOS Archive Utility and Windows Explorer both refuse the archive,
   and a download that will not open is worse than no download.

   Usage
     const blob = LMSZip.zip([{ name: 'a/b.html', data: 'text or Uint8Array' }]);
   ============================================================================= */

window.LMSZip = (function () {
  'use strict';

  /* Table-driven CRC-32, built once. The bitwise loop per byte is ~8× slower and
     a folder of packages is megabytes. */
  const TABLE = (() => {
    const t = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) { c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1); }
      t[i] = c >>> 0;
    }
    return t;
  })();

  function crc32(bytes) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) { c = TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8); }
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  const enc = new TextEncoder();
  const bytesOf = d => (d instanceof Uint8Array ? d : enc.encode(String(d)));

  /* DOS date/time. Zip predates epochs: the format wants 1980-based fields, and a
     zero here makes some tools report the entry as corrupt rather than undated. */
  function dosStamp(date) {
    const y = Math.max(1980, date.getFullYear());
    return {
      time: ((date.getHours() & 31) << 11) | ((date.getMinutes() & 63) << 5) | ((date.getSeconds() / 2) & 31),
      date: (((y - 1980) & 127) << 9) | (((date.getMonth() + 1) & 15) << 5) | (date.getDate() & 31),
    };
  }

  /**
   * @param entries {{ name: string, data: string|Uint8Array, date?: Date }[]}
   * @returns Blob  an `application/zip` ready for a download link
   */
  function zip(entries, when) {
    const stamp = dosStamp(when || new Date());
    const parts = [];        // the archive, in order
    const central = [];      // central-directory records, written after the data
    let offset = 0;

    entries.forEach(entry => {
      const name = enc.encode(entry.name);
      const data = bytesOf(entry.data);
      const sum = crc32(data);

      const local = new Uint8Array(30 + name.length);
      const lv = new DataView(local.buffer);
      lv.setUint32(0, 0x04034b50, true);   // local file header
      lv.setUint16(4, 20, true);           // version needed
      lv.setUint16(6, 0x0800, true);       // UTF-8 names
      lv.setUint16(8, 0, true);            // method 0 = stored
      lv.setUint16(10, stamp.time, true);
      lv.setUint16(12, stamp.date, true);
      lv.setUint32(14, sum, true);
      lv.setUint32(18, data.length, true);
      lv.setUint32(22, data.length, true);
      lv.setUint16(26, name.length, true);
      local.set(name, 30);

      parts.push(local, data);

      const cd = new Uint8Array(46 + name.length);
      const cv = new DataView(cd.buffer);
      cv.setUint32(0, 0x02014b50, true);   // central directory header
      cv.setUint16(4, 20, true);           // version made by
      cv.setUint16(6, 20, true);           // version needed
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, stamp.time, true);
      cv.setUint16(14, stamp.date, true);
      cv.setUint32(16, sum, true);
      cv.setUint32(20, data.length, true);
      cv.setUint32(24, data.length, true);
      cv.setUint16(28, name.length, true);
      cv.setUint32(42, offset, true);      // where this entry's local header sits
      cd.set(name, 46);
      central.push(cd);

      offset += local.length + data.length;
    });

    const cdSize = central.reduce((n, c) => n + c.length, 0);
    const end = new Uint8Array(22);
    const ev = new DataView(end.buffer);
    ev.setUint32(0, 0x06054b50, true);     // end of central directory
    ev.setUint16(8, entries.length, true);
    ev.setUint16(10, entries.length, true);
    ev.setUint32(12, cdSize, true);
    ev.setUint32(16, offset, true);

    return new Blob(parts.concat(central, [end]), { type: 'application/zip' });
  }

  /* One place that knows how to hand a Blob to the browser, so callers do not each
     grow their own anchor-and-revoke dance — and so the revoke actually happens. */
  function download(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    /* Not immediate: Safari has not started reading the blob when click() returns. */
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  /* Filesystem-safe, and never empty. A folder called "Q4 / 2026" would otherwise
     produce a path separator inside a file name. */
  function safeName(s, fallback) {
    const out = String(s || '').replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim();
    return out || (fallback || 'download');
  }

  return { zip, download, crc32, safeName };
})();
