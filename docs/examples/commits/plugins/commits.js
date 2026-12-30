const PROJECT = 'C:\\code\\site'

alula.command({
  title: 'Recent commits',
  icon: 'symbol:code',
  keywords: 'git log',
  run: async () => {
    const { stdout } = await alula.exec('git', ['log', '--format=%h %s', '-20'], PROJECT)
    return stdout.trim().split('\n').map((line) => {
      const [hash] = line.split(' ')
      return {
        title: line.slice(hash.length + 1),
        kind: hash,
        icon: 'symbol:code',
        actions: [
          { label: 'Copy hash', run: () => alula.copy(hash) },
          { label: 'Show in terminal', key: 'Ctrl+O', run: () => alula.terminal(`git -C ${PROJECT} show ${hash}`) },
        ],
      }
    })
  },
})
