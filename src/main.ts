import { NestFactory, Reflector } from '@nestjs/core';
import { ClassSerializerInterceptor, ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  app.useGlobalInterceptors(new ClassSerializerInterceptor(app.get(Reflector)));

  app.useGlobalFilters(new AllExceptionsFilter());

  // --- Swagger Setup ---
  const swaggerEnabled =
    process.env.NODE_ENV !== 'production' ||
    process.env.ENABLE_DOCS_IN_PROD === 'true';

  if (swaggerEnabled) {
    const config = new DocumentBuilder()
      .setTitle(process.env.API_TITLE ?? 'IssueFlow API')
      .setDescription(
        process.env.API_DESCRIPTION ??
          'IssueFlow – Ticket Management Backend Platform',
      )
      .setVersion(process.env.API_VERSION ?? '1.0.0')
      .addBearerAuth(
        { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
        'access-token',
      )
      .build();

    const documentFactory = () => SwaggerModule.createDocument(app, config);

    SwaggerModule.setup(
      process.env.API_DOCS_PATH ?? 'api/docs',
      app,
      documentFactory,
      {
        jsonDocumentUrl: 'api/docs-json',
        yamlDocumentUrl: 'api/docs-yaml',
        swaggerOptions: {
          persistAuthorization: true,
          tagsSorter: 'alpha',
          operationsSorter: 'alpha',
        },
      },
    );
  }
  // --- End Swagger Setup ---

  await app.listen(3000);
}
bootstrap();
