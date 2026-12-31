import {
	type CelebrationKind,
	celebrationScenes,
	createSparkVertices,
	type FireworkBurst,
	maximumBursts,
	sparkStride,
} from "./celebration-scene";
import {
	celebrationMedalFragment,
	celebrationQuadVertex,
	celebrationSkyFragment,
	celebrationSparkFragment,
	celebrationSparkVertex,
} from "./celebration-shaders";

export type CelebrationRenderer = {
	draw: (seconds: number, still: boolean) => void;
	dispose: () => void;
};

export const createCelebrationRenderer = (
	gl: WebGLRenderingContext,
	kind: CelebrationKind,
	pixelRatio: number,
): CelebrationRenderer => {
	const scene = celebrationScenes[kind];
	const compile = (type: number, source: string): WebGLShader => {
		const shader = gl.createShader(type);
		if (!shader) throw new Error("Celebration shader unavailable.");
		gl.shaderSource(shader, source);
		gl.compileShader(shader);
		if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
			throw new Error(
				gl.getShaderInfoLog(shader) ?? "Celebration shader could not compile.",
			);
		return shader;
	};
	const link = (vertex: string, fragment: string): WebGLProgram => {
		const program = gl.createProgram();
		if (!program) throw new Error("Celebration renderer unavailable.");
		const shaders = [
			compile(gl.VERTEX_SHADER, vertex),
			compile(gl.FRAGMENT_SHADER, fragment),
		];
		for (const shader of shaders) gl.attachShader(program, shader);
		gl.linkProgram(program);
		for (const shader of shaders) gl.deleteShader(shader);
		if (!gl.getProgramParameter(program, gl.LINK_STATUS))
			throw new Error("Celebration renderer could not link.");
		return program;
	};
	const sky = link(celebrationQuadVertex, celebrationSkyFragment);
	const sparks = link(celebrationSparkVertex, celebrationSparkFragment);
	const medal = link(celebrationQuadVertex, celebrationMedalFragment);
	const upload = (vertices: Float32Array): WebGLBuffer | null => {
		const buffer = gl.createBuffer();
		gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
		gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
		return buffer;
	};
	const quad = upload(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));
	const sparkVertices = createSparkVertices();
	const sparkBuffer = upload(sparkVertices);
	const sparkCount = sparkVertices.length / sparkStride;
	const slots = Array.from({ length: maximumBursts }, (_, index) =>
		scene.bursts.at(index < scene.bursts.length ? index : -1),
	);
	const burstUniform = new Float32Array(
		slots.flatMap((burst, index): number[] =>
			burst && index < scene.bursts.length
				? [burst.x, burst.y, burst.start, burst.radius]
				: [0, 0, 0, 0],
		),
	);
	const silentBursts = new Float32Array(maximumBursts * 4);
	const tintUniform = new Float32Array(
		slots.flatMap((burst): number[] => [...(burst?.tint ?? [0, 0, 0])]),
	);
	const attribute = (
		program: WebGLProgram,
		name: string,
		size: number,
		stride: number,
		offset: number,
	): void => {
		const location = gl.getAttribLocation(program, name);
		gl.enableVertexAttribArray(location);
		gl.vertexAttribPointer(location, size, gl.FLOAT, false, stride, offset);
	};
	const at = (
		program: WebGLProgram,
		name: string,
	): WebGLUniformLocation | null => gl.getUniformLocation(program, name);
	const drawQuad = (
		program: WebGLProgram,
		seconds: number,
		still: boolean,
	): void => {
		gl.useProgram(program);
		gl.bindBuffer(gl.ARRAY_BUFFER, quad);
		attribute(program, "aPosition", 2, 0, 0);
		gl.uniform2f(
			at(program, "uResolution"),
			gl.drawingBufferWidth,
			gl.drawingBufferHeight,
		);
		gl.uniform1f(at(program, "uTime"), seconds);
		gl.uniform4fv(at(program, "uBursts"), still ? silentBursts : burstUniform);
		gl.uniform3fv(at(program, "uTints"), tintUniform);
	};
	const drawSparks = (
		seconds: number,
		bursts: readonly FireworkBurst[],
	): void => {
		gl.useProgram(sparks);
		gl.bindBuffer(gl.ARRAY_BUFFER, sparkBuffer);
		const stride = sparkStride * Float32Array.BYTES_PER_ELEMENT;
		attribute(sparks, "aSpark", 4, stride, 0);
		attribute(sparks, "aSeed", 2, stride, 4 * Float32Array.BYTES_PER_ELEMENT);
		gl.uniform2f(
			at(sparks, "uResolution"),
			gl.drawingBufferWidth,
			gl.drawingBufferHeight,
		);
		gl.uniform1f(at(sparks, "uTime"), seconds);
		gl.uniform1f(at(sparks, "uScale"), pixelRatio);
		for (const burst of bursts) {
			if (seconds < burst.start || seconds > burst.start + 2.7) continue;
			gl.uniform4f(
				at(sparks, "uBurst"),
				burst.x,
				burst.y,
				burst.start,
				burst.radius,
			);
			gl.uniform1f(at(sparks, "uTrail"), burst.trail);
			gl.uniform1f(at(sparks, "uSpark"), burst.spark);
			gl.uniform3f(at(sparks, "uTint"), ...burst.tint);
			gl.drawArrays(gl.POINTS, 0, sparkCount);
		}
	};
	return {
		draw: (seconds, still): void => {
			gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
			gl.disable(gl.DEPTH_TEST);
			gl.disable(gl.BLEND);
			drawQuad(sky, seconds, still);
			gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
			gl.enable(gl.BLEND);
			gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
			drawSparks(seconds, still ? [] : scene.bursts);
			gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
			drawQuad(medal, seconds, still);
			gl.uniform1f(at(medal, "uStill"), still ? 1 : 0);
			gl.uniform1f(at(medal, "uPlacing"), scene.placing);
			gl.uniform3f(at(medal, "uMetal"), ...scene.metal);
			gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
		},
		dispose: (): void => {
			for (const program of [sky, sparks, medal]) gl.deleteProgram(program);
			for (const buffer of [quad, sparkBuffer]) gl.deleteBuffer(buffer);
		},
	};
};
