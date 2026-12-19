import { type ChildProcess, spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import {
	type Environment,
	environmentName,
	findPorts,
	hostname,
	isRunning,
	output,
	ownsProcess,
	readEnvironment,
	root,
	stateFile,
} from "./dev/environment";

const tailnetAttempts = 10;

const run = (command: string, args: string[], cwd = root) => {
	const result = spawnSync(command, args, { cwd, encoding: "utf8" });
	if (result.status !== 0)
		throw new Error(
			`${command} ${args.join(" ")} failed\n${result.stderr || result.error?.message}`,
		);
};

const isInstalled = (command: string) => output("which", [command]) !== "";

const requireTool = (command: string, hint: string) => {
	if (!isInstalled(command)) throw new Error(`${command} not found (${hint})`);
};

const saveEnvironment = (environment: Environment) => {
	mkdirSync(path.dirname(stateFile), { recursive: true });
	writeFileSync(stateFile, JSON.stringify(environment, null, 2));
};

const stopEnvironment = (environment: Environment) => {
	for (const service of environment.processes.filter(ownsProcess)) {
		try {
			process.kill(-service.pid, "SIGTERM");
		} catch {}
	}
	if (environment.containers.length)
		spawnSync("docker", ["rm", "-f", ...environment.containers]);
	for (const alias of environment.aliases)
		spawnSync("portless", ["alias", "--remove", alias]);
	rmSync(stateFile, { force: true });
};

const printUrls = ({ name, urls }: Environment) => {
	console.log(`\n▶ Downtime dev environment: ${name}`);
	for (const [label, url] of Object.entries(urls))
		console.log(`  ${label.padEnd(18)} ${url}`);
	console.log('  Answer an approval  make reply TEXT="Yes, go ahead"\n');
};

const startEnvironment = async (
	environment: Environment,
	tailscaleIp: string,
) => {
	const { name, ports, urls } = environment;

	const track = (child: ChildProcess, port: number) => {
		if (child.pid) environment.processes.push({ pid: child.pid, port });
		saveEnvironment(environment);
	};

	const shutdownWith = (child: ChildProcess, label: string) => {
		child.once("error", (error) =>
			shutdown(`${label} failed to start: ${error.message}`),
		);
		child.once("exit", () =>
			shutdown(`${label} stopped, shutting everything down`),
		);
	};

	const startService = (
		label: string,
		port: number,
		command: string,
		args: string[],
		cwd: string,
		env: NodeJS.ProcessEnv,
	) => {
		const child = spawn(command, args, {
			cwd,
			detached: true,
			env: { ...process.env, ...env },
			stdio: ["ignore", "inherit", "inherit"],
		});
		track(child, port);
		shutdownWith(child, label);
	};

	const startContainer = (service: string, args: string[]) => {
		const container = `downtime-${name}-${service}`;
		environment.containers.push(container);
		saveEnvironment(environment);
		spawnSync("docker", ["rm", "-f", container]);
		run("docker", ["run", "-d", "--name", container, ...args]);
	};

	const publish = (app: string, port: number) => {
		const alias = hostname(name, app);
		environment.aliases.push(alias);
		saveEnvironment(environment);
		run("portless", ["alias", alias, String(port), "--force"]);
		return output("portless", ["get", alias]);
	};

	const shareOnTailnet = async (port: number) => {
		let log = "";
		for (let attempt = 0; attempt < tailnetAttempts; attempt++) {
			const child = spawn(
				"tailscale",
				["serve", `--tcp=${port}`, `tcp://127.0.0.1:${port}`],
				{ detached: true },
			);
			track(child, port);
			log = "";
			const ready = await new Promise<boolean>((resolve) => {
				const read = (chunk: Buffer) => {
					log += chunk;
					if (log.includes("Available within your tailnet")) resolve(true);
				};
				child.stdout.on("data", read);
				child.stderr.on("data", read);
				child.once("error", () => resolve(false));
				child.once("close", () => resolve(false));
			});
			if (ready) {
				shutdownWith(child, "Tailscale");
				return `http://${tailscaleIp}:${port}`;
			}
			await sleep(200 + Math.random() * 800);
		}
		throw new Error(`Tailscale could not share port ${port}\n${log}`);
	};

	run("portless", ["proxy", "start"]);
	urls.App = publish("downtime", ports.web);
	urls.Mailbox = publish("downtime-mail", ports.mailbox);
	urls.PocketBase = `${publish("downtime-pocketbase", ports.pocketbase)}/_/`;
	if (tailscaleIp) {
		urls["App (tailnet)"] = await shareOnTailnet(ports.web);
		urls["Mailbox (tailnet)"] = await shareOnTailnet(ports.mailbox);
	}

	startContainer("mailpit", [
		"-p",
		`127.0.0.1:${ports.mailbox}:8025`,
		"-p",
		`127.0.0.1:${ports.smtp}:1025`,
		"axllent/mailpit",
	]);
	startContainer("replies", [
		"-p",
		`127.0.0.1:${ports.replySmtp}:3025`,
		"-p",
		`127.0.0.1:${ports.replyImap}:3143`,
		"-e",
		"GREENMAIL_OPTS=-Dgreenmail.setup.test.smtp -Dgreenmail.setup.test.imap -Dgreenmail.hostname=0.0.0.0 -Dgreenmail.auth.disabled",
		"greenmail/standalone:2.1.3",
	]);

	const pocketbaseUrl = `http://127.0.0.1:${ports.pocketbase}`;
	startService(
		"PocketBase",
		ports.pocketbase,
		"go",
		[
			"run",
			".",
			"serve",
			"--automigrate",
			"--dev",
			`--http=127.0.0.1:${ports.pocketbase}`,
		],
		path.join(root, "server"),
		{
			APP_URL: process.env.APP_URL || urls["App (tailnet)"] || urls.App,
			DIRECTORY_MOCK: process.env.DIRECTORY_MOCK || "true",
			DEV_SMTP_HOST: "127.0.0.1",
			DEV_SMTP_PORT: String(ports.smtp),
			IMAP_HOST: "127.0.0.1",
			IMAP_PORT: String(ports.replyImap),
			IMAP_SECURITY: "none",
			IMAP_USER: "downtime@corp.local",
			IMAP_PASSWORD: "dev",
			REPLY_TO: "downtime@corp.local",
			DEV_SUPERUSER_EMAIL: "admin@dev.local",
			DEV_SUPERUSER_PASSWORD: "devpassword123",
			DEV_ADMIN_EMAIL: process.env.DEV_ADMIN_EMAIL || "noa.peretz@corp.local",
		},
	);

	const web = path.join(root, "web");
	if (!existsSync(path.join(web, "node_modules")))
		run("bun", ["install", "--frozen-lockfile"], web);
	await waitUntilHealthy(`${pocketbaseUrl}/api/health`);
	startService(
		"Web",
		ports.web,
		"bun",
		[
			"run",
			"dev",
			"--host",
			"127.0.0.1",
			"--port",
			String(ports.web),
			"--strictPort",
		],
		web,
		{ POCKETBASE_URL: pocketbaseUrl },
	);
	await waitUntilHealthy(`http://127.0.0.1:${ports.web}`);
};

const waitUntilHealthy = async (url: string) => {
	while (
		!(await fetch(url).then(
			(response) => response.ok,
			() => false,
		))
	)
		await sleep(300);
};

const shutdown = (reason?: string): never => {
	if (reason) console.error(reason);
	stopEnvironment(environment);
	process.exit(reason ? 1 : 0);
};

requireTool("docker", "needed for Mailpit");
requireTool("go", "https://go.dev/dl");
requireTool("portless", "bun add -g portless");

const previous = readEnvironment();
if (previous && isRunning(previous)) {
	console.log("Already running for this checkout.");
	printUrls(previous);
	process.exit(0);
}
if (previous) {
	stopEnvironment(previous);
	while (previous.processes.some(ownsProcess)) await sleep(100);
}

const environment: Environment = {
	name: environmentName(),
	supervisor: process.pid,
	ports: await findPorts(),
	urls: {},
	aliases: [],
	containers: [],
	processes: [],
};
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"] as const)
	process.on(signal, () => shutdown());

try {
	const tailscaleIp = isInstalled("tailscale")
		? output("tailscale", ["ip", "-4"]).split("\n")[0]
		: "";
	await startEnvironment(environment, tailscaleIp);
	printUrls(environment);
} catch (error) {
	shutdown(error instanceof Error ? error.message : String(error));
}
