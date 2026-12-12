'use client';

import React, { useEffect, useRef } from 'react';

interface ShaderSpotlightBackdropProps {
  intensity?: 'low' | 'medium' | 'high';
  className?: string;
}

const VERTEX_SHADER = `
  attribute vec2 a_position;
  void main() {
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER = `
  precision mediump float;
  uniform vec2 u_resolution;
  uniform float u_time;
  uniform float u_intensity;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  void main() {
    vec2 uv = gl_FragCoord.xy / max(u_resolution, vec2(1.0));
    vec2 centered = uv - vec2(0.5, 0.35);
    centered.x *= u_resolution.x / max(u_resolution.y, 1.0);

    float sweepA = sin(u_time * 0.28 + uv.x * 2.6) * 0.12;
    float sweepB = cos(u_time * 0.21 - uv.y * 2.1) * 0.10;
    float beam = exp(-length(centered + vec2(sweepA, sweepB)) * 2.2);

    float cloud = noise(uv * 3.5 + vec2(u_time * 0.05, -u_time * 0.03));
    float grain = (hash(gl_FragCoord.xy + fract(u_time) * 100.0) - 0.5) * 0.035;

    vec3 obsidian = vec3(0.078, 0.078, 0.078);
    vec3 crimsonDeep = vec3(0.32, 0.02, 0.04);
    vec3 crimsonGlow = vec3(0.898, 0.035, 0.078);

    vec3 color = obsidian;
    color += crimsonDeep * (beam * 0.85 + cloud * 0.22) * u_intensity;
    color += crimsonGlow * pow(beam, 2.6) * 0.38 * u_intensity;
    color += grain;

    gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
  }
`;

function compileShader(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

/**
 * Custom WebGL GLSL spotlight & film-grain shader backdrop with graceful CSS radial fallback
 * and automatic pause under prefers-reduced-motion.
 */
export function ShaderSpotlightBackdrop({
  intensity = 'medium',
  className = ''
}: ShaderSpotlightBackdropProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let gl: WebGLRenderingContext | null = null;
    try {
      gl = (canvas.getContext('webgl2') ?? canvas.getContext('webgl')) as WebGLRenderingContext | null;
    } catch {
      gl = null;
    }

    if (!gl) return;

    const vert = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const frag = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vert || !frag) {
      if (vert) gl.deleteShader(vert);
      if (frag) gl.deleteShader(frag);
      return;
    }

    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vert);
    gl.attachShader(program, frag);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      gl.deleteShader(vert);
      gl.deleteShader(frag);
      return;
    }

    const positionLocation = gl.getAttribLocation(program, 'a_position');
    const resolutionLocation = gl.getUniformLocation(program, 'u_resolution');
    const timeLocation = gl.getUniformLocation(program, 'u_time');
    const intensityLocation = gl.getUniformLocation(program, 'u_intensity');

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const intensityScale = intensity === 'high' ? 1.25 : intensity === 'low' ? 0.65 : 0.95;
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      gl?.viewport(0, 0, canvas.width, canvas.height);
    };

    resize();
    const observer =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => resize()) : null;
    observer?.observe(canvas);

    let rafId = 0;
    const start = performance.now();

    const drawFrame = (now: number) => {
      if (!gl) return;
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.enableVertexAttribArray(positionLocation);
      gl.vertexAttribPointer(positionLocation, 2, gl.FLOAT, false, 0, 0);
      gl.uniform2f(resolutionLocation, canvas.width, canvas.height);
      gl.uniform1f(timeLocation, prefersReducedMotion ? 1.2 : (now - start) / 1000);
      gl.uniform1f(intensityLocation, intensityScale);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    };

    drawFrame(start);

    if (!prefersReducedMotion) {
      const loop = (now: number) => {
        if (!document.hidden) {
          drawFrame(now);
        }
        rafId = window.requestAnimationFrame(loop);
      };
      rafId = window.requestAnimationFrame(loop);
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      observer?.disconnect();
      gl?.deleteBuffer(buffer);
      gl?.deleteProgram(program);
      gl?.deleteShader(vert);
      gl?.deleteShader(frag);
    };
  }, [intensity]);

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden bg-[radial-gradient(ellipse_at_top,_rgba(229,9,20,0.22)_0%,_rgba(20,20,20,0.94)_58%,_#141414_100%)] ${className}`}
    >
      <canvas ref={canvasRef} className="h-full w-full opacity-90" />
      <div className="absolute inset-0 bg-gradient-to-b from-black/25 via-transparent to-[#141414]" />
    </div>
  );
}
