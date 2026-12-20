import { frameworksConfig } from '@framework-performance/results/frameworks-config'

export function affectedFrameworks(paths: string[]) {
  const names = new Set<string>()
  for (const path of paths) {
    if (
      path.startsWith('packages/docs/') ||
      path.startsWith('packages/results/data/')
    )
      continue

    const [root, project] = path.split('/', 2)
    if (root !== 'packages' || !project) return frameworksConfig

    const framework = frameworksConfig.find(
      ({ app, starter }) =>
        app?.package === project || starter?.package === project,
    )
    if (!framework) return frameworksConfig
    names.add(framework.name)
  }

  if (!names.size) return frameworksConfig
  return frameworksConfig.filter(({ name }) => names.has(name))
}

export function ciFrameworks(selection = process.env.CI_FRAMEWORKS) {
  if (selection === undefined) return frameworksConfig
  const names = selection.split(',')
  const frameworks = frameworksConfig.filter(({ name }) => names.includes(name))
  if (frameworks.length !== names.length)
    throw new Error(`Invalid CI framework selection: ${selection}`)
  return frameworks
}
