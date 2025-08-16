import { useEffect, useRef } from 'react'
import './App.css'
import Phaser from 'phaser'

class MainScene extends Phaser.Scene {
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys
  private player!: Phaser.GameObjects.Sprite
  private lastDir: 'down' | 'up' | 'left' | 'right' = 'down'
  private pointerDir: { dx: number; dy: number } = { dx: 0, dy: 0 }

  constructor() {
    super('main')
  }

  preload() {
    // Tente carregar spritesheet real em public/assets/hero.png
    // Esperado: 3 colunas x 4 linhas, 16x16 por frame (down, left, right, up)
    this.load.spritesheet('hero', '/assets/hero.png', {
      frameWidth: 16,
      frameHeight: 16,
    })
  }

  private createFallbackHeroSpritesheet() {
    const frameW = 16
    const frameH = 16
    const directions: Array<'down' | 'left' | 'right' | 'up'> = [
      'down',
      'left',
      'right',
      'up',
    ]
    const framesPerDirection = 2
    const cols = framesPerDirection
    const rows = directions.length
    const canvasTexture = this.textures.createCanvas(
      'hero',
      frameW * cols,
      frameH * rows,
    )
    if (!canvasTexture) return
    const ctx = canvasTexture.getContext()

    const palette = { body: '#2563eb', face: '#facc15', accent: '#111827' }
    const drawHeroFrame = (dx: number, dy: number) => {
      ctx.fillStyle = palette.body
      ctx.fillRect(dx + 6, dy + 4, 4, 6)
      ctx.fillStyle = palette.face
      ctx.fillRect(dx + 5, dy + 1, 6, 4)
      ctx.fillStyle = palette.accent
      ctx.fillRect(dx + 5, dy + 10, 2, 3)
      ctx.fillRect(dx + 9, dy + 10, 2, 3)
    }

    directions.forEach((dir, row) => {
      for (let i = 0; i < framesPerDirection; i++) {
        const dx = i * frameW
        const dy = row * frameH
        drawHeroFrame(dx, dy)
        if (i === 1) {
          ctx.clearRect(dx + 5, dy + 10, 2, 3)
          ctx.clearRect(dx + 9, dy + 10, 2, 3)
          ctx.fillStyle = palette.accent
          ctx.fillRect(dx + 6, dy + 10, 2, 3)
          ctx.fillRect(dx + 8, dy + 10, 2, 3)
        }
        canvasTexture.add(`${dir}_${i}`, 0, dx, dy, frameW, frameH)
      }
    })
    canvasTexture.refresh()

    directions.forEach((dir) => {
      this.anims.create({
        key: `walk-${dir}`,
        frames: [
          { key: 'hero', frame: `${dir}_0` },
          { key: 'hero', frame: `${dir}_1` },
        ],
        frameRate: 8,
        repeat: -1,
      })
    })
  }

  create() {
    this.cursors = this.input.keyboard!.createCursorKeys()

    // Se não carregou spritesheet real, cria fallback programático
    if (!this.textures.exists('hero')) {
      this.createFallbackHeroSpritesheet()
      this.player = this.add.sprite(160, 120, 'hero', 'down_0')
    } else {
      // Animations para spritesheet 3x4 (3 colunas, 4 linhas)
      const framesPerRow = 3
      const directions: Array<'down' | 'left' | 'right' | 'up'> = [
        'down',
        'left',
        'right',
        'up',
      ]
      directions.forEach((dir, row) => {
        const start = row * framesPerRow
        this.anims.create({
          key: `walk-${dir}`,
          frames: this.anims.generateFrameNumbers('hero', {
            frames: [start + 0, start + 1, start + 2],
          }),
          frameRate: 8,
          repeat: -1,
        })
      })

      this.player = this.add.sprite(160, 120, 'hero', 0)
    }
    this.player.setOrigin(0.5)

    // Click/Touch: mover na direção do pointer enquanto pressionado
    const updatePointer = (pointer: Phaser.Input.Pointer | null) => {
      if (!pointer) {
        this.pointerDir = { dx: 0, dy: 0 }
        return
      }
      const worldX = pointer.worldX
      const worldY = pointer.worldY
      const dx = worldX - this.player.x
      const dy = worldY - this.player.y
      const len = Math.hypot(dx, dy) || 1
      this.pointerDir = { dx: dx / len, dy: dy / len }
    }

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => updatePointer(p))
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (p.isDown) updatePointer(p)
    })
    this.input.on('pointerup', () => (this.pointerDir = { dx: 0, dy: 0 }))
  }

  update() {
    const speed = 100
    if (!this.cursors) return
    let dx = 0
    let dy = 0
    if (this.cursors.left?.isDown) dx -= 1
    if (this.cursors.right?.isDown) dx += 1
    if (this.cursors.up?.isDown) dy -= 1
    if (this.cursors.down?.isDown) dy += 1

    // Controle por clique/toque
    if (this.pointerDir.dx !== 0 || this.pointerDir.dy !== 0) {
      dx = this.pointerDir.dx
      dy = this.pointerDir.dy
    }
    const len = Math.hypot(dx, dy) || 1
    const dt = this.game.loop.delta / 1000
    this.player.x += (dx / len) * speed * dt
    this.player.y += (dy / len) * speed * dt

    // Limitar dentro da área 320x240 com margem de 8px (metade do sprite 16x16)
    const half = 8
    const maxX = 320 - half
    const maxY = 240 - half
    const minX = half
    const minY = half
    this.player.x = Phaser.Math.Clamp(this.player.x, minX, maxX)
    this.player.y = Phaser.Math.Clamp(this.player.y, minY, maxY)

    if (dx !== 0 || dy !== 0) {
      let dir: 'down' | 'up' | 'left' | 'right' = this.lastDir
      if (Math.abs(dx) > Math.abs(dy)) dir = dx > 0 ? 'right' : 'left'
      else dir = dy > 0 ? 'down' : 'up'
      this.lastDir = dir
      this.player.anims.play(`walk-${dir}`, true)
    } else {
      this.player.anims.stop()
      this.player.setFrame(`${this.lastDir}_0`)
    }
  }
}

function GameCanvas() {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const gameRef = useRef<Phaser.Game | null>(null)

  useEffect(() => {
    if (!containerRef.current) return
    if (gameRef.current) return

    const config: Phaser.Types.Core.GameConfig = {
      type: Phaser.AUTO,
      width: 320,
      height: 240,
      parent: containerRef.current,
      backgroundColor: '#0b1220',
      pixelArt: true,
      scene: [MainScene],
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    }
    gameRef.current = new Phaser.Game(config)

    // nada

    return () => {
      gameRef.current?.destroy(true)
      gameRef.current = null
    }
  }, [])

  return (
    <div className="min-h-dvh text-white flex items-center justify-center p-4 pb-10">
      <div className="w-full max-w-[960px]">
        <h1 className="text-xl font-bold mb-3">Portfolio Quest</h1>
        <div className="relative w-full aspect-[4/3] bg-slate-800 rounded-lg shadow-lg border border-slate-700">
          <div ref={containerRef} className="absolute inset-0" />
        </div>
      </div>
    </div>
  )
}

export default function App() {
  return <GameCanvas />
}
