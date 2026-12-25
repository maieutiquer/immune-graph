// Installed on the operator Mac. Only verified age archives leave the local recovery folder.
import CryptoKit
import Foundation

let fm = FileManager.default
let home = fm.homeDirectoryForCurrentUser
let drive = home.appendingPathComponent("Library/Mobile Documents/com~apple~CloudDocs")
let daily = #"^[0-9]{4}-[0-9]{2}-[0-9]{2}\.dump\.age$"#
let snapshots = ["pre-migration.dump.age", "pre-upgrade-19.dump.age"]

func fail(_ reason: String) -> Never {
    fputs("iCloud backup: \(reason). Will retry.\n", stderr)
    exit(1)
}

func isDaily(_ name: String) -> Bool {
    name.range(of: daily, options: .regularExpression) != nil
}

// An archive can sit locally for days before iCloud is enabled or a retry succeeds.
// Authenticate missing copies with age and discard all plaintext.
func authenticate(_ local: URL, source: URL) throws {
    let age = Process()
    age.executableURL = source.deletingLastPathComponent().appendingPathComponent("age")
    age.arguments = ["-d", "-i", source.appendingPathComponent("identity.txt").path, local.path]
    age.standardOutput = FileHandle.nullDevice
    age.standardError = FileHandle.nullDevice
    try age.run()
    age.waitUntilExit()
    guard age.terminationStatus == 0 else { fail("archive authentication failed") }
}

func mirror(_ target: String, refresh: String, digest: String) throws {
    guard ["staging", "production"].contains(target), fm.isUbiquitousItem(at: drive) else {
        fail("iCloud Drive unavailable or invalid environment")
    }
    let source = home.appendingPathComponent("Library/Application Support/Immune Routes/Recovery/\(target)")
    var destination = drive
    for component in ["Immune Routes", "Backups", target] {
        destination.appendPathComponent(component)
        if !fm.fileExists(atPath: destination.path) {
            try fm.createDirectory(at: destination, withIntermediateDirectories: false,
                                   attributes: [.posixPermissions: 0o700])
        }
        let info = try destination.resourceValues(forKeys: [.isDirectoryKey, .isSymbolicLinkKey])
        guard info.isDirectory == true && info.isSymbolicLink == false else { fail("unexpected folder") }
    }
    let names = try fm.contentsOfDirectory(atPath: source.path)
    let days = names.filter(isDaily).sorted().suffix(7)
    guard !days.isEmpty else { fail("no local daily archives") }
    let selected = Array(days) + snapshots.filter(names.contains)
    for name in selected {
        let local = source.appendingPathComponent(name)
        let remote = destination.appendingPathComponent(name)
        let info = try local.resourceValues(forKeys: [.isRegularFileKey, .isSymbolicLinkKey])
        guard info.isRegularFile == true && info.isSymbolicLink == false else {
            fail("unexpected local archive type")
        }
        let bytes = try Data(contentsOf: local)
        guard bytes.starts(with: "age-encryption.org/v1\n".utf8) else { fail("unencrypted source") }
        if fm.fileExists(atPath: remote.path) {
            let state = try remote.resourceValues(forKeys: [.isRegularFileKey, .isSymbolicLinkKey,
                .ubiquitousItemDownloadingStatusKey, .ubiquitousItemHasUnresolvedConflictsKey])
            guard state.isRegularFile == true, state.isSymbolicLink == false,
                  state.ubiquitousItemHasUnresolvedConflicts != true else { fail("unexpected destination") }
            if state.ubiquitousItemDownloadingStatus == .notDownloaded {
                try fm.startDownloadingUbiquitousItem(at: remote)
                fail("waiting for existing copy")
            }
            if try Data(contentsOf: remote, options: .mappedIfSafe) == bytes { continue }
            // Only an explicit refresh may replace today's copy. Bind the
            // exception to the exact ciphertext that passed the restore drill.
            guard name == refresh, name == days.last,
                  SHA256.hash(data: bytes).map({ String(format: "%02x", $0) }).joined() == digest
            else { fail("archive differs, keeping existing iCloud copy") }
            try bytes.write(to: remote, options: .atomic)
        } else {
            try authenticate(local, source: source)
            try bytes.write(to: remote, options: .withoutOverwriting)
        }
    }

    // Only prune older dated copies once seven newer copies are confirmed uploaded.
    for attempt in 0...30 {
        let uploaded = try selected.allSatisfy { name in
            let url = destination.appendingPathComponent(name)
            let state = try url.resourceValues(forKeys: [.ubiquitousItemIsUploadedKey,
                .ubiquitousItemUploadingErrorKey, .ubiquitousItemHasUnresolvedConflictsKey])
            if state.ubiquitousItemUploadingError != nil || state.ubiquitousItemHasUnresolvedConflicts == true {
                fail("upload error or conflict")
            }
            return state.ubiquitousItemIsUploaded == true
        }
        if uploaded {
            if days.count == 7, let oldest = days.first {
                for name in try fm.contentsOfDirectory(atPath: destination.path)
                    where isDaily(name) && name < oldest {
                    let file = destination.appendingPathComponent(name)
                    let info = try file.resourceValues(forKeys: [.isRegularFileKey, .isSymbolicLinkKey])
                    if info.isRegularFile == true && info.isSymbolicLink == false {
                        try fm.removeItem(at: file)
                    }
                }
            }
            print("\(target): \(selected.count) encrypted iCloud uploads verified")
            return
        }
        if attempt < 30 { Thread.sleep(forTimeInterval: 2) }
    }
    fail("upload still pending")
}

do {
    let args = CommandLine.arguments
    guard args.count == 2 || args.count == 4 else { fail("invalid arguments") }
    try mirror(args[1], refresh: args.count == 4 ? args[2] : "", digest: args.count == 4 ? args[3] : "")
} catch {
    fail("file access failed (\((error as NSError).code))")
}
