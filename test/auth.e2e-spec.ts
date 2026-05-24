import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ClassSerializerInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import * as request from 'supertest';
import * as jwt from 'jsonwebtoken';
import { AppModule } from '../src/app.module';
import { AllExceptionsFilter } from '../src/common/filters/all-exceptions.filter';
import { UsersService } from '../src/users/users.service';

const RUN_ID = Date.now().toString(36);

describe('Auth E2E – Phase 01', () => {
  let app: INestApplication;
  let validToken: string;

  const USERNAME = `auth_e2e_${RUN_ID}`;
  const PASSWORD = 'pass123';

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalInterceptors(
      new ClassSerializerInterceptor(app.get(Reflector)),
    );
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.init();

    // Seed a test user directly via UsersService (POST /users requires JWT)
    const usersService = app.get(UsersService);
    await usersService.create({
      username: USERNAME,
      email: `${USERNAME}@test.com`,
      fullName: 'Auth E2E User',
      password: PASSWORD,
      role: 'ADMIN' as any,
    });

    const loginRes = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ username: USERNAME, password: PASSWORD });
    validToken = loginRes.body.accessToken;
  });

  afterAll(async () => {
    await app.close();
  });

  // E-AUTH-01
  it('E-AUTH-01: Login with valid credentials returns JWT', async () => {
    const res = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ username: USERNAME, password: PASSWORD });

    expect(res.status).toBe(200);
    expect(res.body.accessToken).toBeDefined();
    expect(res.body.tokenType).toBe('Bearer');
    expect(res.body.expiresIn).toBe(3600);
  });

  // E-AUTH-02
  it('E-AUTH-02: Login with invalid password is rejected', async () => {
    const res = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ username: USERNAME, password: 'wrongpassword' });

    expect(res.status).toBe(401);
  });

  // E-AUTH-03
  it('E-AUTH-03: Login with non-existent username is rejected', async () => {
    const res = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ username: `no_such_user_${RUN_ID}`, password: PASSWORD });

    expect(res.status).toBe(401);
  });

  // E-AUTH-04
  it('E-AUTH-04: Login with missing fields returns 400', async () => {
    const res = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ username: USERNAME }); // password omitted

    expect(res.status).toBe(400);
  });

  // E-AUTH-05
  it('E-AUTH-05: GET /auth/me with valid token returns user profile', async () => {
    const res = await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', `Bearer ${validToken}`);

    expect(res.status).toBe(200);
    expect(res.body.username).toBe(USERNAME);
    expect(res.body.password).toBeUndefined();
  });

  // E-AUTH-06
  it('E-AUTH-06: GET /auth/me without token returns 401', async () => {
    const res = await request(app.getHttpServer()).get('/auth/me');

    expect(res.status).toBe(401);
  });

  // E-AUTH-07
  it('E-AUTH-07: Logout invalidates token; subsequent GET /auth/me returns 401', async () => {
    const usersService = app.get(UsersService);
    const throwawayUsername = `auth_logout_${RUN_ID}`;
    await usersService.create({
      username: throwawayUsername,
      email: `${throwawayUsername}@test.com`,
      fullName: 'Throwaway User',
      password: PASSWORD,
      role: 'DEVELOPER' as any,
    });

    const loginRes = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ username: throwawayUsername, password: PASSWORD });
    const throwawayToken = loginRes.body.accessToken;

    const logoutRes = await request(app.getHttpServer())
      .post('/auth/logout')
      .set('Authorization', `Bearer ${throwawayToken}`);
    expect(logoutRes.status).toBe(200);

    // Token must now be rejected via real deny-list check in the request cycle
    const meRes = await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', `Bearer ${throwawayToken}`);
    expect(meRes.status).toBe(401);
  });

  // E-AUTH-08
  it('E-AUTH-08: Using expired JWT returns 401', async () => {
    const jwtSecret = process.env.JWT_SECRET ?? 'secret';
    const expiredToken = jwt.sign(
      {
        sub: 'fake-user-id',
        username: USERNAME,
        role: 'ADMIN',
        jti: 'expired-jti',
      },
      jwtSecret,
      { expiresIn: -1 },
    );

    const res = await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', `Bearer ${expiredToken}`);

    expect(res.status).toBe(401);
  });
});
