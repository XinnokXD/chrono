package app.chrono.study;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.media.MediaScannerConnection;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;

@CapacitorPlugin(name = "ChronoMedia")
public class ChronoMediaPlugin extends Plugin {

    @PluginMethod
    public void saveImageToGallery(PluginCall call) {
        String rawBase64 = call.getString("base64", "");
        String rawFilename = call.getString("filename", "chrono-timetable.png");
        String rawAlbum = call.getString("album", "Chrono");

        if (rawBase64 == null || rawBase64.trim().isEmpty()) {
            call.reject("Missing image data");
            return;
        }

        // Strip optional data URL prefix
        int commaIdx = rawBase64.indexOf(',');
        String cleanBase64 = (rawBase64.startsWith("data:") && commaIdx >= 0)
            ? rawBase64.substring(commaIdx + 1)
            : rawBase64;

        String safeName = sanitizeFilename(rawFilename);
        String safeAlbum = sanitizeAlbum(rawAlbum);
        String mimeType = safeName.toLowerCase().endsWith(".jpg") || safeName.toLowerCase().endsWith(".jpeg")
            ? "image/jpeg"
            : "image/png";

        byte[] bytes;
        try {
            bytes = Base64.decode(cleanBase64, Base64.DEFAULT);
        } catch (IllegalArgumentException e) {
            call.reject("Invalid base64 image data");
            return;
        }
        if (bytes == null || bytes.length == 0) {
            call.reject("Empty image data");
            return;
        }

        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ContentResolver resolver = getContext().getContentResolver();
                ContentValues values = new ContentValues();
                values.put(MediaStore.Images.Media.DISPLAY_NAME, safeName);
                values.put(MediaStore.Images.Media.MIME_TYPE, mimeType);
                values.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/" + safeAlbum);
                values.put(MediaStore.Images.Media.DATE_TAKEN, System.currentTimeMillis());
                values.put(MediaStore.Images.Media.IS_PENDING, 1);

                Uri uri = resolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values);
                if (uri == null) {
                    call.reject("Failed to create MediaStore entry");
                    return;
                }

                try (OutputStream out = resolver.openOutputStream(uri)) {
                    if (out == null) {
                        resolver.delete(uri, null, null);
                        call.reject("Failed to open output stream");
                        return;
                    }
                    out.write(bytes);
                    out.flush();
                } catch (Exception writeErr) {
                    resolver.delete(uri, null, null);
                    throw writeErr;
                }

                ContentValues done = new ContentValues();
                done.put(MediaStore.Images.Media.IS_PENDING, 0);
                resolver.update(uri, done, null, null);

                JSObject res = new JSObject();
                res.put("saved", true);
                res.put("uri", uri.toString());
                res.put("filename", safeName);
                res.put("displayPath", "Pictures/" + safeAlbum + "/" + safeName);
                call.resolve(res);
            } else {
                File picturesDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_PICTURES);
                File albumDir = new File(picturesDir, safeAlbum);
                if (!albumDir.exists() && !albumDir.mkdirs()) {
                    call.reject("Failed to create Pictures/" + safeAlbum);
                    return;
                }
                File outFile = new File(albumDir, safeName);
                try (FileOutputStream fos = new FileOutputStream(outFile)) {
                    fos.write(bytes);
                    fos.flush();
                }
                MediaScannerConnection.scanFile(
                    getContext(),
                    new String[] { outFile.getAbsolutePath() },
                    new String[] { mimeType },
                    null
                );

                JSObject res = new JSObject();
                res.put("saved", true);
                res.put("uri", Uri.fromFile(outFile).toString());
                res.put("filename", safeName);
                res.put("displayPath", "Pictures/" + safeAlbum + "/" + safeName);
                call.resolve(res);
            }
        } catch (Exception e) {
            call.reject("Failed to save image: " + e.getMessage());
        }
    }

    private String sanitizeFilename(String raw) {
        String name = (raw == null || raw.trim().isEmpty()) ? "chrono-timetable.png" : raw.trim();
        name = name.replaceAll("[^a-zA-Z0-9._-]", "-");
        if (name.startsWith(".")) name = "chrono-" + name.substring(1);
        if (!name.toLowerCase().endsWith(".png") && !name.toLowerCase().endsWith(".jpg") && !name.toLowerCase().endsWith(".jpeg")) {
            name = name + ".png";
        }
        return name;
    }

    private String sanitizeAlbum(String raw) {
        String album = (raw == null || raw.trim().isEmpty()) ? "Chrono" : raw.trim();
        album = album.replaceAll("[^a-zA-Z0-9_-]", "");
        return album.isEmpty() ? "Chrono" : album;
    }
}
