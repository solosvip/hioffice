import AppKit

MainActor.assumeIsolated {
  let app = NSApplication.shared
  let shell = Shell()
  app.delegate = shell
  app.setActivationPolicy(.regular)
  withExtendedLifetime(shell) { app.run() }
}
