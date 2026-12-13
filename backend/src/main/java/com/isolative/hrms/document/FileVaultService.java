package com.isolative.hrms.document;

import com.isolative.hrms.common.exception.BusinessRuleException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.*;
import java.util.Set;
import java.util.UUID;

@Service
public class FileVaultService {
    private static final long MAX_BYTES = 10L * 1024 * 1024;
    private static final Set<String> ALLOWED_EXTENSIONS = Set.of(
            "pdf", "png", "jpg", "jpeg", "doc", "docx", "xls", "xlsx", "csv", "txt"
    );
    private static final Set<String> ALLOWED_CONTENT_TYPES = Set.of(
            "application/pdf",
            "image/png",
            "image/jpeg",
            "application/msword",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            "application/vnd.ms-excel",
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            "text/csv",
            "text/plain",
            "application/octet-stream"
    );

    private final Path rootDir;

    public FileVaultService(@Value("${hrms.storage.root-path:./hrms-storage}") String storageRoot) throws IOException {
        this.rootDir = Paths.get(storageRoot).toAbsolutePath().normalize();
        Files.createDirectories(this.rootDir);
    }

    public StoredFile store(MultipartFile file, String subFolder) {
        if (file == null || file.isEmpty()) {
            throw new BusinessRuleException("Uploaded file cannot be empty.");
        }
        if (file.getSize() > MAX_BYTES) {
            throw new BusinessRuleException("File exceeds maximum allowed size of 10 MB.");
        }
        String original = file.getOriginalFilename() == null ? "file" : Paths.get(file.getOriginalFilename()).getFileName().toString();
        String ext = extractExtension(original);
        if (!ALLOWED_EXTENSIONS.contains(ext)) {
            throw new BusinessRuleException("Unsupported file extension: ." + ext);
        }
        String contentType = file.getContentType() == null ? "application/octet-stream" : file.getContentType().toLowerCase();
        if (!ALLOWED_CONTENT_TYPES.contains(contentType)) {
            throw new BusinessRuleException("Unsupported file MIME type: " + contentType);
        }

        String safeFolder = subFolder.replaceAll("[^a-zA-Z0-9_-]", "");
        String storedFilename = UUID.randomUUID() + "." + ext;
        Path targetDir = rootDir.resolve(safeFolder).normalize();
        if (!targetDir.startsWith(rootDir)) {
            throw new BusinessRuleException("Invalid storage path.");
        }
        try {
            Files.createDirectories(targetDir);
            Path destination = targetDir.resolve(storedFilename).normalize();
            if (!destination.startsWith(targetDir)) {
                throw new BusinessRuleException("Path traversal detected.");
            }
            Files.copy(file.getInputStream(), destination, StandardCopyOption.REPLACE_EXISTING);
            String relativePath = safeFolder + "/" + storedFilename;
            return new StoredFile(original, storedFilename, relativePath, contentType, file.getSize());
        } catch (IOException e) {
            throw new BusinessRuleException("Failed to store uploaded file securely.");
        }
    }

    public Path resolveSafePath(String relativePath) {
        Path resolved = rootDir.resolve(relativePath).normalize();
        if (!resolved.startsWith(rootDir)) {
            throw new BusinessRuleException("Access outside private vault is forbidden.");
        }
        return resolved;
    }

    public Resource loadAsResource(String relativePath) {
        try {
            Path file = resolveSafePath(relativePath);
            Resource resource = new UrlResource(file.toUri());
            if (!resource.exists() || !resource.isReadable()) {
                throw new BusinessRuleException("Requested file is unavailable in storage.");
            }
            return resource;
        } catch (Exception e) {
            throw new BusinessRuleException("Unable to read stored file.");
        }
    }

    public void deleteQuietly(String relativePath) {
        if (relativePath == null || relativePath.isBlank()) return;
        try {
            Files.deleteIfExists(resolveSafePath(relativePath));
        } catch (IOException ignored) {
        }
    }

    public Path getRootDir() {
        return rootDir;
    }

    private String extractExtension(String filename) {
        int idx = filename.lastIndexOf('.');
        if (idx < 0 || idx == filename.length() - 1) return "";
        return filename.substring(idx + 1).toLowerCase();
    }

    public record StoredFile(String originalName, String storedName, String relativePath, String contentType, long sizeBytes) {}
}
