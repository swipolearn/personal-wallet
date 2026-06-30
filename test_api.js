const apiKey = 'wpk_41366b1bc05928faa4ca93580e0a5343fadeecda1848439f';
const baseUrl = 'https://api.wapka.org/v1';

async function testUpload(endpoint, fieldName) {
  const fd = new FormData();
  fd.append(fieldName, new Blob(['hello world'], { type: 'text/plain' }), 'hello.txt');
  fd.append('folder_id', 0);

  try {
    const res = await fetch(`${baseUrl}/${endpoint}`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`
      },
      body: fd
    });
    const text = await res.text();
    console.log(`[POST /${endpoint} ${fieldName}] ${res.status} -> ${text}`);
  } catch (err) {
    console.log(`[POST] Error -> ${err.message}`);
  }
}

async function run() {
  await testUpload('upload', 'file');
  await testUpload('files/upload', 'file');
  await testUpload('files', 'upload');
  await testUpload('file_create', 'file');
}
run();
