;(() => {
  /*@@MC_HELPER@@*/
  MC_SRG.addTag = ['m_20049_']
  PlayerEvents.tick(event => {
    if (event.server.players.contains(event.player)) MC(event.player, 'addTag', 'dc_tick')
  })

  // Observe the real startup listener calling the server script, then forward
  // the call unchanged. No production script needs a test hook.
  ServerEvents.loaded(() => {
    let noise = global.injuryFusionNoise
    global.injuryFusionNoise = (level, x, y, z, quiet) => {
      let sent = noise(level, x, y, z, quiet)
      if (x == -454.5 && y == 200 && z == -951.5) {
        level.server.players.forEach(p => MC(p, 'addTag', 'dc_noise'))
      }
      return sent
    }
})
})()

;(() => {
  let probe = Java.loadClass('dcprobe.Probe')
  ServerEvents.tick(() => { probe.scriptTicks++ })
})()
