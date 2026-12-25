// Installed on the operator Mac. Only verified age archives leave the local recovery folder.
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

func mirror(_ target: String) throws {
    guard ["staging", "production"].contains(target), fm.isUbiquitousItem(at: drive) else {
        fail("iCloud Drive unavailable or invalid environment")
    }
    let source = home.appendingPathComponent("Library/Application Support/Immune Graph/Recovery/\(target)")
    var destination = drive
    for component in ["Immune Graph", "Backups", target] {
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
        let bytes = try Data(contentsOf: local, options: .mappedIfSafe)
        guard bytes.starts(with: "age-encryption.org/v1\n".utf8) else { fail("unencrypted source") }
        if fm.fileExists(atPath: remote.path) {
            let state = try remote.resourceValues(forKeys: [.isSymbolicLinkKey, .ubiquitousItemDownloadingStatusKey])
            guard state.isSymbolicLink == false else { fail("unexpected destination") }
            if state.ubiquitousItemDownloadingStatus == .notDownloaded {
                try fm.startDownloadingUbiquitousItem(at: remote)
                fail("waiting for existing copy")
            }
            if try Data(contentsOf: remote, options: .mappedIfSafe) == bytes { continue }
        }
        try bytes.write(to: remote, options: .atomic)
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
    try mirror(CommandLine.arguments.last ?? "")
} catch {
    fail("file access failed (\((error as NSError).code))")
}
