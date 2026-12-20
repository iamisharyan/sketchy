import type {
  CustomExportFormat,
  CustomShapeRenderer,
  CustomToolDefinition,
  SketchForgePlugin,
} from '@/types/plugin';

class PluginRegistryImpl {
  private plugins = new Map<string, { plugin: SketchForgePlugin; enabled: boolean }>();
  private listeners = new Set<() => void>();

  public register(plugin: SketchForgePlugin, enabled = true): void {
    this.plugins.set(plugin.id, { plugin, enabled });
    this.emit();
  }

  public unregister(pluginId: string): void {
    this.plugins.delete(pluginId);
    this.emit();
  }

  public setEnabled(pluginId: string, enabled: boolean): void {
    const entry = this.plugins.get(pluginId);
    if (entry) {
      entry.enabled = enabled;
      this.emit();
    }
  }

  public list(): { plugin: SketchForgePlugin; enabled: boolean }[] {
    return Array.from(this.plugins.values());
  }

  public getTools(): CustomToolDefinition[] {
    const out: CustomToolDefinition[] = [];
    for (const { plugin, enabled } of this.plugins.values()) {
      if (enabled && plugin.tools) out.push(...plugin.tools);
    }
    return out;
  }

  public getExporters(): CustomExportFormat[] {
    const out: CustomExportFormat[] = [];
    for (const { plugin, enabled } of this.plugins.values()) {
      if (enabled && plugin.exporters) out.push(...plugin.exporters);
    }
    return out;
  }

  public getRenderer(shapeKey: string): CustomShapeRenderer | undefined {
    for (const { plugin, enabled } of this.plugins.values()) {
      if (!enabled || !plugin.renderers) continue;
      const found = plugin.renderers.find((r) => r.shapeKey === shapeKey);
      if (found) return found;
    }
    return undefined;
  }

  public subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(): void {
    for (const fn of this.listeners) fn();
  }
}

export const pluginRegistry = new PluginRegistryImpl();
