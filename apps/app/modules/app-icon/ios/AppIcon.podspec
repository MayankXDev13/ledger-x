Pod::Spec.new do |s|
  s.name           = 'AppIcon'
  s.version        = '1.0.0'
  s.summary        = 'Dynamic launcher icon switcher for Ledger-X'
  s.description    = 'Switches between bundled Ledger-X alternate app icons at runtime.'
  s.license        = 'MIT'
  s.author         = 'Ledger-X'
  s.homepage       = 'https://github.com/MayankXDev13/ledger-x'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { :path => '.' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.source_files = "**/*.{h,m,swift}"
end
