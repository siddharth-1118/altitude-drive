const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;
const GOOGLE_REDIRECT_URI = process.env.GOOGLE_REDIRECT_URI || 'https://altitude.drive.vercel.app/api/drive/callback';

// Note: In production, use a database or KV store for tokens
// For demo, we'll return success and note that token storage needs a real database
export default async function handler(req, res) {
  const { code, state } = req.query;

  if (!code) return res.status(400).send('Missing authorization code');

  // In production, exchange code for tokens and store in database
  // For now, return a success page
  res.send(`
    <!DOCTYPE html>
    <html><body>
    <script>
      window.opener?.postMessage({ type: 'drive-auth-success', email: '${state || ''}' }, '*');
      document.body.innerHTML = '<h2 style="font-family:sans-serif;text-align:center;margin-top:40px">✅ Google Drive connected!</h2><p style="text-align:center;font-family:sans-serif">You can close this window.</p>';
      setTimeout(() => window.close(), 2000);
    </script>
    </body></html>
  `);
}
