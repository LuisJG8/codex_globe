import { Color, Group, Sprite, SpriteMaterial, Vector3 } from 'three';
import type { Ambassador } from '../types/ambassador';
import { createCodexMarkerTexture } from './createCodexMarkerTexture';
import { latLngToVector3 } from './math';

const MARKER_BASE_SIZE = 0.108;
const MARKER_SELECTED_SCALE = 1.14;
const MARKER_SURFACE_OFFSET = 0.016;
const BASE_TINT = new Color('#ffffff');
const ACTIVE_TINT = new Color('#ffffff');

export class MarkerLayer {
  public readonly mesh = new Group();
  private readonly markerPositions: Vector3[] = [];
  private readonly markerSprites: Sprite[] = [];
  private selectedIndex: number | null = null;
  private readonly baseMaterial: SpriteMaterial;
  private readonly activeMaterial: SpriteMaterial;

  constructor(private readonly ambassadors: Ambassador[], private readonly radius: number) {
    const iconTexture = createCodexMarkerTexture();

    this.baseMaterial = new SpriteMaterial({
      map: iconTexture,
      color: BASE_TINT,
      transparent: true,
      opacity: 0.98,
      depthTest: true,
      depthWrite: false,
    });

    this.activeMaterial = this.baseMaterial.clone();
    this.activeMaterial.color.copy(ACTIVE_TINT);
    this.activeMaterial.opacity = 1;

    this.populateSprites();
  }

  public getAmbassadorByInstanceId(instanceId: number): Ambassador | null {
    return this.ambassadors[instanceId] ?? null;
  }

  public getIndexByAmbassadorId(ambassadorId: string | null): number | null {
    if (ambassadorId === null) {
      return null;
    }

    const index = this.ambassadors.findIndex((ambassador) => ambassador.id === ambassadorId);
    return index >= 0 ? index : null;
  }

  public getSurfacePosition(index: number, target: Vector3): Vector3 {
    const source = this.markerPositions[index];
    if (!source) {
      return target.set(0, 0, this.radius);
    }

    return target.copy(source);
  }

  public setSelectedIndex(index: number | null): void {
    if (this.selectedIndex === index) {
      return;
    }

    if (this.selectedIndex !== null) {
      const previous = this.markerSprites[this.selectedIndex];
      if (previous) {
        previous.material = this.baseMaterial;
        previous.scale.setScalar(MARKER_BASE_SIZE);
      }
    }

    this.selectedIndex = index;

    if (this.selectedIndex !== null) {
      const selected = this.markerSprites[this.selectedIndex];
      if (selected) {
        selected.material = this.activeMaterial;
        selected.scale.setScalar(MARKER_BASE_SIZE * MARKER_SELECTED_SCALE);
      }
    }
  }

  private populateSprites(): void {
    const tempPosition = new Vector3();

    for (let i = 0; i < this.ambassadors.length; i += 1) {
      const ambassador = this.ambassadors[i];
      if (!ambassador) {
        continue;
      }

      latLngToVector3(ambassador.lat, ambassador.lng, this.radius + MARKER_SURFACE_OFFSET, tempPosition);
      const sprite = new Sprite(this.baseMaterial);
      sprite.position.copy(tempPosition);
      sprite.scale.setScalar(MARKER_BASE_SIZE);
      sprite.renderOrder = 3;
      sprite.userData.instanceId = i;

      this.markerPositions.push(tempPosition.clone());
      this.markerSprites.push(sprite);
      this.mesh.add(sprite);
    }
  }
}
