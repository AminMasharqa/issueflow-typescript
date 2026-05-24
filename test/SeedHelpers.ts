import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { User, UserRole } from '../src/entities/user.entity';
import { Project } from '../src/entities/project.entity';
import {
  Ticket,
  TicketPriority,
  TicketStatus,
  TicketType,
} from '../src/entities/ticket.entity';
import { UsersService } from '../src/users/users.service';

const DEFAULT_PASSWORD = 'pass123';

let app: INestApplication | undefined;
let counter = 0;

function nextSuffix(): string {
  counter += 1;
  return `${Date.now().toString(36)}_${process.pid}_${counter}`;
}

/** Bind the Nest app once in beforeAll before calling seed helpers. */
export function setSeedApp(nestApp: INestApplication): void {
  app = nestApp;
}

function getApp(): INestApplication {
  if (!app) {
    throw new Error(
      'SeedHelpers: call setSeedApp(app) in beforeAll before using seed helpers',
    );
  }
  return app;
}

async function login(username: string, password: string): Promise<string> {
  const res = await request(getApp().getHttpServer())
    .post('/auth/login')
    .send({ username, password });

  if (res.status !== 200 || !res.body.accessToken) {
    throw new Error(
      `SeedHelpers: login failed for "${username}" (${res.status}): ${JSON.stringify(res.body)}`,
    );
  }

  return res.body.accessToken as string;
}

async function createUser(
  role: UserRole,
): Promise<{ user: User; token: string }> {
  const suffix = nextSuffix();
  const roleLabel = role === UserRole.ADMIN ? 'admin' : 'dev';
  const username = `seed_${roleLabel}_${suffix}`;
  const usersService = getApp().get(UsersService);

  const user = await usersService.create({
    username,
    email: `${username}@test.com`,
    fullName: role === UserRole.ADMIN ? 'Seed Admin' : 'Seed Developer',
    password: DEFAULT_PASSWORD,
    role,
  });

  const token = await login(username, DEFAULT_PASSWORD);
  return { user, token };
}

export async function createAdminUser(): Promise<{
  user: User;
  token: string;
}> {
  return createUser(UserRole.ADMIN);
}

export async function createDevUser(): Promise<{ user: User; token: string }> {
  return createUser(UserRole.DEVELOPER);
}

export async function createProject(token: string): Promise<Project> {
  const meRes = await request(getApp().getHttpServer())
    .get('/auth/me')
    .set('Authorization', `Bearer ${token}`);

  if (meRes.status !== 200 || !meRes.body.id) {
    throw new Error(
      `SeedHelpers: could not resolve project owner from token (${meRes.status}): ${JSON.stringify(meRes.body)}`,
    );
  }

  const suffix = nextSuffix();
  const res = await request(getApp().getHttpServer())
    .post('/projects')
    .set('Authorization', `Bearer ${token}`)
    .send({
      name: `Seed Project ${suffix}`,
      description: 'Created by SeedHelpers',
      ownerId: meRes.body.id as string,
    });

  if (res.status !== 200 && res.status !== 201) {
    throw new Error(
      `SeedHelpers: createProject failed (${res.status}): ${JSON.stringify(res.body)}`,
    );
  }

  return res.body as Project;
}

export type CreateTicketOverrides = Partial<{
  title: string;
  description: string;
  status: TicketStatus;
  priority: TicketPriority;
  type: TicketType;
  assigneeId: string;
  dueDate: string;
}>;

export async function createTicket(
  token: string,
  projectId: string,
  overrides: CreateTicketOverrides = {},
): Promise<Ticket> {
  const suffix = nextSuffix();
  const payload = {
    title: `Seed Ticket ${suffix}`,
    description: 'Created by SeedHelpers',
    status: TicketStatus.TODO,
    priority: TicketPriority.MEDIUM,
    type: TicketType.BUG,
    projectId,
    ...overrides,
  };

  const res = await request(getApp().getHttpServer())
    .post('/tickets')
    .set('Authorization', `Bearer ${token}`)
    .send(payload);

  if (res.status !== 200 && res.status !== 201) {
    throw new Error(
      `SeedHelpers: createTicket failed (${res.status}): ${JSON.stringify(res.body)}`,
    );
  }

  return res.body as Ticket;
}
