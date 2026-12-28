package app.chrono.study;

import android.app.Activity;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.util.Log;
import androidx.activity.result.IntentSenderRequest;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.auth.api.identity.AuthorizationClient;
import com.google.android.gms.auth.api.identity.AuthorizationRequest;
import com.google.android.gms.auth.api.identity.AuthorizationResult;
import com.google.android.gms.auth.api.identity.Identity;
import com.google.android.gms.common.api.ApiException;
import com.google.android.gms.common.api.Scope;
import java.io.BufferedReader;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONArray;
import org.json.JSONObject;

@CapacitorPlugin(name = "ChronoGoogleDrive")
public class ChronoGoogleDrivePlugin extends Plugin {
    private static final String TAG = "ChronoGoogleDrive";
    private static final String PREFS = "chrono_google_drive_prefs";
    private static final String KEY_CONNECTED = "connected";
    private static final String KEY_EMAIL = "email";
    private static final String KEY_NAME = "name";
    private static final String KEY_PICTURE = "picture";
    private static final String KEY_FILE_ID = "file_id";
    private static final String KEY_LAST_SYNCED = "last_synced_at";
    private static final String KEY_LAST_TOKEN = "last_token";

    private static final String BACKUP_FILE_NAME = "Chrono-Backup.json";
    private static final String SCOPE_DRIVE_APPDATA = "https://www.googleapis.com/auth/drive.appdata";
    private static final String SCOPE_EMAIL = "https://www.googleapis.com/auth/userinfo.email";
    private static final String SCOPE_PROFILE = "https://www.googleapis.com/auth/userinfo.profile";
    private static final String SCOPE_OPENID = "openid";

    private static final ExecutorService IO = Executors.newSingleThreadExecutor();

    private interface TokenCallback {
        void onToken(String accessToken);
        void onError(String message, boolean needsReauth);
    }

    private TokenCallback pendingTokenCallback;

    @Override
    public void load() {
        super.load();
        if (getActivity() instanceof MainActivity) {
            ((MainActivity) getActivity()).setAuthPlugin(this);
        }
    }

    private SharedPreferences prefs() {
        return getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    private String getClientId() {
        try {
            return getContext().getString(R.string.google_oauth_android_client_id);
        } catch (Exception e) {
            return "";
        }
    }

    private List<Scope> requestedScopes() {
        return Arrays.asList(
            new Scope(SCOPE_DRIVE_APPDATA),
            new Scope(SCOPE_EMAIL),
            new Scope(SCOPE_PROFILE),
            new Scope(SCOPE_OPENID)
        );
    }

    private AuthorizationRequest buildAuthRequest() {
        return AuthorizationRequest.builder()
            .setRequestedScopes(requestedScopes())
            .build();
    }

    public void onAuthActivityResult(int resultCode, Intent data) {
        TokenCallback cb = pendingTokenCallback;
        pendingTokenCallback = null;
        if (cb == null) return;

        if (resultCode != Activity.RESULT_OK || data == null) {
            cb.onError("ยกเลิกการเชื่อมต่อบัญชี Google", true);
            return;
        }
        try {
            AuthorizationResult result = Identity.getAuthorizationClient(getActivity())
                .getAuthorizationResultFromIntent(data);
            String token = result.getAccessToken();
            if (token == null || token.isEmpty()) {
                cb.onError("ไม่ได้รับสิทธิ์เข้าถึง Google Drive กรุณาลองอีกครั้ง", true);
                return;
            }
            prefs().edit().putString(KEY_LAST_TOKEN, token).apply();
            cb.onToken(token);
        } catch (ApiException e) {
            Log.w(TAG, "Auth result ApiException: status=" + e.getStatusCode(), e);
            cb.onError("เข้าสู่ระบบ Google ไม่สำเร็จ (รหัส " + e.getStatusCode() + ")", true);
        } catch (Exception e) {
            Log.w(TAG, "Auth result error", e);
            cb.onError("เข้าสู่ระบบ Google ไม่สำเร็จ: " + safeMsg(e), true);
        }
    }

    private void acquireAccessToken(boolean interactive, TokenCallback cb) {
        Activity activity = getActivity();
        if (activity == null) {
            cb.onError("ไม่พบหน้าต่างแอป", false);
            return;
        }
        AuthorizationClient client = Identity.getAuthorizationClient(activity);
        client.authorize(buildAuthRequest())
            .addOnSuccessListener(result -> {
                if (result.hasResolution()) {
                    if (!interactive) {
                        cb.onError("กรุณากดเชื่อมต่อ Google อีกครั้ง", true);
                        return;
                    }
                    PendingIntent pi = result.getPendingIntent();
                    if (pi == null || !(activity instanceof MainActivity)) {
                        cb.onError("ไม่สามารถเปิดหน้าต่างเข้าสู่ระบบ Google ได้", true);
                        return;
                    }
                    try {
                        pendingTokenCallback = cb;
                        IntentSenderRequest req = new IntentSenderRequest.Builder(pi.getIntentSender()).build();
                        ((MainActivity) activity).launchGoogleAuth(req);
                    } catch (Exception e) {
                        pendingTokenCallback = null;
                        cb.onError("เปิดหน้าต่าง Google ไม่สำเร็จ: " + safeMsg(e), true);
                    }
                } else {
                    String token = result.getAccessToken();
                    if (token == null || token.isEmpty()) {
                        cb.onError("ไม่ได้รับ Access Token จาก Google", true);
                        return;
                    }
                    prefs().edit().putString(KEY_LAST_TOKEN, token).apply();
                    cb.onToken(token);
                }
            })
            .addOnFailureListener(e -> {
                Log.w(TAG, "authorize() failed", e);
                String code = "";
                if (e instanceof ApiException) {
                    code = " (รหัส " + ((ApiException) e).getStatusCode() + ")";
                }
                cb.onError("เชื่อมต่อ Google ไม่สำเร็จ" + code, true);
            });
    }

    @PluginMethod
    public void getStatus(PluginCall call) {
        SharedPreferences p = prefs();
        JSObject res = new JSObject();
        res.put("available", true);
        res.put("connected", p.getBoolean(KEY_CONNECTED, false));
        res.put("email", p.getString(KEY_EMAIL, ""));
        res.put("name", p.getString(KEY_NAME, ""));
        res.put("picture", p.getString(KEY_PICTURE, ""));
        res.put("lastSyncedAt", p.getString(KEY_LAST_SYNCED, ""));
        res.put("scope", "drive.appdata");
        res.put("fileName", BACKUP_FILE_NAME);
        res.put("clientId", getClientId());
        call.resolve(res);
    }

    @PluginMethod
    public void signIn(PluginCall call) {
        acquireAccessToken(true, new TokenCallback() {
            @Override
            public void onToken(String accessToken) {
                IO.execute(() -> {
                    try {
                        JSONObject userInfo = fetchUserInfo(accessToken);
                        String email = userInfo.optString("email", "");
                        String name = userInfo.optString("name", "");
                        String picture = userInfo.optString("picture", "");

                        RemoteFileMeta remote = findLatestBackupFile(accessToken);
                        SharedPreferences.Editor ed = prefs().edit()
                            .putBoolean(KEY_CONNECTED, true)
                            .putString(KEY_EMAIL, email)
                            .putString(KEY_NAME, name)
                            .putString(KEY_PICTURE, picture);
                        if (remote != null) {
                            ed.putString(KEY_FILE_ID, remote.id);
                            if (remote.modifiedTime != null && !remote.modifiedTime.isEmpty()) {
                                ed.putString(KEY_LAST_SYNCED, remote.modifiedTime);
                            }
                        } else {
                            ed.remove(KEY_FILE_ID);
                        }
                        ed.apply();

                        JSObject res = new JSObject();
                        res.put("ok", true);
                        res.put("connected", true);
                        res.put("email", email);
                        res.put("name", name);
                        res.put("picture", picture);
                        if (remote != null) {
                            JSObject rf = new JSObject();
                            rf.put("exists", true);
                            rf.put("id", remote.id);
                            rf.put("updatedAt", remote.modifiedTime);
                            rf.put("size", remote.size);
                            res.put("remoteFile", rf);
                        } else {
                            res.put("remoteFile", JSObject.NULL);
                        }
                        call.resolve(res);
                    } catch (HttpError he) {
                        JSObject res = new JSObject();
                        res.put("ok", false);
                        res.put("needsReauth", he.code == 401);
                        res.put("error", he.getMessage());
                        call.resolve(res);
                    } catch (Exception e) {
                        Log.w(TAG, "signIn finalize failed", e);
                        JSObject res = new JSObject();
                        res.put("ok", false);
                        res.put("error", safeMsg(e));
                        call.resolve(res);
                    }
                });
            }

            @Override
            public void onError(String message, boolean needsReauth) {
                JSObject res = new JSObject();
                res.put("ok", false);
                res.put("needsReauth", needsReauth);
                res.put("error", message);
                call.resolve(res);
            }
        });
    }

    @PluginMethod
    public void signOut(PluginCall call) {
        SharedPreferences p = prefs();
        String lastToken = p.getString(KEY_LAST_TOKEN, "");
        p.edit()
            .putBoolean(KEY_CONNECTED, false)
            .remove(KEY_EMAIL)
            .remove(KEY_NAME)
            .remove(KEY_PICTURE)
            .remove(KEY_FILE_ID)
            .remove(KEY_LAST_TOKEN)
            .apply();

        if (lastToken != null && !lastToken.isEmpty()) {
            IO.execute(() -> {
                try {
                    URL url = new URL("https://oauth2.googleapis.com/revoke?token=" + URLEncoder.encode(lastToken, "UTF-8"));
                    HttpURLConnection conn = (HttpURLConnection) url.openConnection();
                    conn.setRequestMethod("POST");
                    conn.setConnectTimeout(8000);
                    conn.setReadTimeout(8000);
                    conn.setRequestProperty("Content-Type", "application/x-www-form-urlencoded");
                    conn.getResponseCode();
                    conn.disconnect();
                } catch (Exception ignored) {
                }
            });
        }

        JSObject res = new JSObject();
        res.put("ok", true);
        res.put("connected", false);
        call.resolve(res);
    }

    @PluginMethod
    public void checkRemoteBackup(PluginCall call) {
        boolean interactive = Boolean.TRUE.equals(call.getBoolean("interactive", false));
        acquireAccessToken(interactive, new TokenCallback() {
            @Override
            public void onToken(String accessToken) {
                IO.execute(() -> {
                    try {
                        RemoteFileMeta remote = findLatestBackupFile(accessToken);
                        JSObject res = new JSObject();
                        res.put("ok", true);
                        res.put("exists", remote != null);
                        if (remote != null) {
                            res.put("fileId", remote.id);
                            res.put("updatedAt", remote.modifiedTime);
                            res.put("size", remote.size);
                            prefs().edit().putString(KEY_FILE_ID, remote.id).apply();
                        }
                        call.resolve(res);
                    } catch (HttpError he) {
                        JSObject res = new JSObject();
                        res.put("ok", false);
                        res.put("needsReauth", he.code == 401);
                        res.put("error", he.getMessage());
                        call.resolve(res);
                    } catch (Exception e) {
                        JSObject res = new JSObject();
                        res.put("ok", false);
                        res.put("error", safeMsg(e));
                        call.resolve(res);
                    }
                });
            }

            @Override
            public void onError(String message, boolean needsReauth) {
                JSObject res = new JSObject();
                res.put("ok", false);
                res.put("needsReauth", needsReauth);
                res.put("error", message);
                call.resolve(res);
            }
        });
    }

    @PluginMethod
    public void uploadBackup(PluginCall call) {
        String payload = call.getString("payload", "");
        boolean interactive = Boolean.TRUE.equals(call.getBoolean("interactive", false));
        if (payload == null || payload.isEmpty()) {
            JSObject res = new JSObject();
            res.put("ok", false);
            res.put("error", "ไม่พบข้อมูลสำหรับสำรอง");
            call.resolve(res);
            return;
        }

        acquireAccessToken(interactive, new TokenCallback() {
            @Override
            public void onToken(String accessToken) {
                IO.execute(() -> {
                    try {
                        SharedPreferences p = prefs();
                        String cachedId = p.getString(KEY_FILE_ID, "");
                        JSONObject saved = null;

                        if (cachedId != null && !cachedId.isEmpty()) {
                            try {
                                saved = updateBackupFile(accessToken, cachedId, payload);
                            } catch (HttpError he) {
                                if (he.code == 404) {
                                    cachedId = "";
                                } else {
                                    throw he;
                                }
                            }
                        }

                        if (saved == null) {
                            RemoteFileMeta existing = findLatestBackupFile(accessToken);
                            if (existing != null) {
                                saved = updateBackupFile(accessToken, existing.id, payload);
                            } else {
                                saved = createBackupFile(accessToken, payload);
                            }
                        }

                        String fileId = saved.optString("id", "");
                        String modifiedTime = saved.optString("modifiedTime", "");

                        SharedPreferences.Editor ed = p.edit()
                            .putBoolean(KEY_CONNECTED, true)
                            .putString(KEY_FILE_ID, fileId);
                        if (!modifiedTime.isEmpty()) {
                            ed.putString(KEY_LAST_SYNCED, modifiedTime);
                        }
                        ed.apply();

                        JSObject res = new JSObject();
                        res.put("ok", true);
                        res.put("fileId", fileId);
                        res.put("savedAt", modifiedTime);
                        res.put("email", p.getString(KEY_EMAIL, ""));
                        call.resolve(res);
                    } catch (HttpError he) {
                        JSObject res = new JSObject();
                        res.put("ok", false);
                        res.put("needsReauth", he.code == 401);
                        res.put("error", he.getMessage());
                        call.resolve(res);
                    } catch (Exception e) {
                        Log.w(TAG, "uploadBackup failed", e);
                        JSObject res = new JSObject();
                        res.put("ok", false);
                        res.put("error", safeMsg(e));
                        call.resolve(res);
                    }
                });
            }

            @Override
            public void onError(String message, boolean needsReauth) {
                JSObject res = new JSObject();
                res.put("ok", false);
                res.put("needsReauth", needsReauth);
                res.put("error", message);
                call.resolve(res);
            }
        });
    }

    @PluginMethod
    public void downloadBackup(PluginCall call) {
        boolean interactive = Boolean.TRUE.equals(call.getBoolean("interactive", true));
        acquireAccessToken(interactive, new TokenCallback() {
            @Override
            public void onToken(String accessToken) {
                IO.execute(() -> {
                    try {
                        RemoteFileMeta remote = findLatestBackupFile(accessToken);
                        if (remote == null) {
                            JSObject res = new JSObject();
                            res.put("ok", true);
                            res.put("found", false);
                            call.resolve(res);
                            return;
                        }
                        String content = downloadFileContent(accessToken, remote.id);
                        SharedPreferences.Editor ed = prefs().edit()
                            .putBoolean(KEY_CONNECTED, true)
                            .putString(KEY_FILE_ID, remote.id);
                        if (remote.modifiedTime != null && !remote.modifiedTime.isEmpty()) {
                            ed.putString(KEY_LAST_SYNCED, remote.modifiedTime);
                        }
                        ed.apply();

                        JSObject res = new JSObject();
                        res.put("ok", true);
                        res.put("found", true);
                        res.put("fileId", remote.id);
                        res.put("updatedAt", remote.modifiedTime);
                        res.put("size", remote.size);
                        res.put("data", content);
                        call.resolve(res);
                    } catch (HttpError he) {
                        JSObject res = new JSObject();
                        res.put("ok", false);
                        res.put("needsReauth", he.code == 401);
                        res.put("error", he.getMessage());
                        call.resolve(res);
                    } catch (Exception e) {
                        Log.w(TAG, "downloadBackup failed", e);
                        JSObject res = new JSObject();
                        res.put("ok", false);
                        res.put("error", safeMsg(e));
                        call.resolve(res);
                    }
                });
            }

            @Override
            public void onError(String message, boolean needsReauth) {
                JSObject res = new JSObject();
                res.put("ok", false);
                res.put("needsReauth", needsReauth);
                res.put("error", message);
                call.resolve(res);
            }
        });
    }

    private static class RemoteFileMeta {
        String id;
        String modifiedTime;
        long size;
    }

    private static class HttpError extends Exception {
        final int code;
        HttpError(int code, String message) {
            super(message);
            this.code = code;
        }
    }

    private JSONObject fetchUserInfo(String accessToken) throws Exception {
        String body = httpGet("https://www.googleapis.com/oauth2/v3/userinfo", accessToken);
        return new JSONObject(body);
    }

    private RemoteFileMeta findLatestBackupFile(String accessToken) throws Exception {
        String q = URLEncoder.encode("name='" + BACKUP_FILE_NAME + "' and trashed=false", "UTF-8");
        String fields = URLEncoder.encode("files(id,name,modifiedTime,size)", "UTF-8");
        String orderBy = URLEncoder.encode("modifiedTime desc", "UTF-8");
        String url = "https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=" + q
            + "&fields=" + fields + "&orderBy=" + orderBy + "&pageSize=5";
        JSONObject json = new JSONObject(httpGet(url, accessToken));
        JSONArray files = json.optJSONArray("files");
        if (files == null || files.length() == 0) {
            return null;
        }
        JSONObject f = files.getJSONObject(0);
        RemoteFileMeta meta = new RemoteFileMeta();
        meta.id = f.optString("id", "");
        meta.modifiedTime = f.optString("modifiedTime", "");
        meta.size = f.optLong("size", 0L);
        return meta.id.isEmpty() ? null : meta;
    }

    private JSONObject createBackupFile(String accessToken, String content) throws Exception {
        String boundary = "----ChronoBoundary" + System.currentTimeMillis();
        JSONObject meta = new JSONObject();
        meta.put("name", BACKUP_FILE_NAME);
        meta.put("mimeType", "application/json");
        JSONArray parents = new JSONArray();
        parents.put("appDataFolder");
        meta.put("parents", parents);

        ByteArrayOutputStream out = new ByteArrayOutputStream();
        String part1 = "--" + boundary + "\r\n"
            + "Content-Type: application/json; charset=UTF-8\r\n\r\n"
            + meta.toString() + "\r\n"
            + "--" + boundary + "\r\n"
            + "Content-Type: application/json; charset=UTF-8\r\n\r\n";
        String part2 = "\r\n--" + boundary + "--\r\n";
        out.write(part1.getBytes(StandardCharsets.UTF_8));
        out.write(content.getBytes(StandardCharsets.UTF_8));
        out.write(part2.getBytes(StandardCharsets.UTF_8));

        String urlStr = "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,modifiedTime";
        HttpURLConnection conn = (HttpURLConnection) new URL(urlStr).openConnection();
        conn.setRequestMethod("POST");
        conn.setDoOutput(true);
        conn.setConnectTimeout(15000);
        conn.setReadTimeout(25000);
        conn.setRequestProperty("Authorization", "Bearer " + accessToken);
        conn.setRequestProperty("Content-Type", "multipart/related; boundary=" + boundary);
        byte[] bytes = out.toByteArray();
        conn.setFixedLengthStreamingMode(bytes.length);
        try (OutputStream os = conn.getOutputStream()) {
            os.write(bytes);
        }
        String resp = readResponse(conn);
        return new JSONObject(resp);
    }

    private JSONObject updateBackupFile(String accessToken, String fileId, String content) throws Exception {
        String urlStr = "https://www.googleapis.com/upload/drive/v3/files/"
            + URLEncoder.encode(fileId, "UTF-8")
            + "?uploadType=media&fields=id,name,modifiedTime";
        HttpURLConnection conn = (HttpURLConnection) new URL(urlStr).openConnection();
        conn.setRequestMethod("PATCH");
        conn.setDoOutput(true);
        conn.setConnectTimeout(15000);
        conn.setReadTimeout(25000);
        conn.setRequestProperty("Authorization", "Bearer " + accessToken);
        conn.setRequestProperty("Content-Type", "application/json; charset=UTF-8");
        byte[] bytes = content.getBytes(StandardCharsets.UTF_8);
        conn.setFixedLengthStreamingMode(bytes.length);
        try (OutputStream os = conn.getOutputStream()) {
            os.write(bytes);
        }
        String resp = readResponse(conn);
        return new JSONObject(resp);
    }

    private String downloadFileContent(String accessToken, String fileId) throws Exception {
        String urlStr = "https://www.googleapis.com/drive/v3/files/"
            + URLEncoder.encode(fileId, "UTF-8") + "?alt=media";
        return httpGet(urlStr, accessToken);
    }

    private String httpGet(String urlStr, String accessToken) throws Exception {
        HttpURLConnection conn = (HttpURLConnection) new URL(urlStr).openConnection();
        conn.setRequestMethod("GET");
        conn.setConnectTimeout(15000);
        conn.setReadTimeout(25000);
        conn.setRequestProperty("Authorization", "Bearer " + accessToken);
        return readResponse(conn);
    }

    private String readResponse(HttpURLConnection conn) throws Exception {
        int code = conn.getResponseCode();
        InputStream is = (code >= 200 && code < 300) ? conn.getInputStream() : conn.getErrorStream();
        StringBuilder sb = new StringBuilder();
        if (is != null) {
            try (BufferedReader br = new BufferedReader(new InputStreamReader(is, StandardCharsets.UTF_8))) {
                String line;
                while ((line = br.readLine()) != null) {
                    sb.append(line);
                }
            }
        }
        conn.disconnect();
        if (code < 200 || code >= 300) {
            throw new HttpError(code, "Google Drive API HTTP " + code + (sb.length() > 0 ? ": " + trimError(sb.toString()) : ""));
        }
        return sb.toString();
    }

    private static String trimError(String raw) {
        try {
            JSONObject obj = new JSONObject(raw);
            if (obj.has("error")) {
                Object err = obj.get("error");
                if (err instanceof JSONObject) {
                    return ((JSONObject) err).optString("message", raw);
                }
                return String.valueOf(err);
            }
        } catch (Exception ignored) {
        }
        return raw.length() > 140 ? raw.substring(0, 140) : raw;
    }

    private static String safeMsg(Throwable e) {
        String m = e.getMessage();
        return (m == null || m.isEmpty()) ? e.getClass().getSimpleName() : m;
    }
}
