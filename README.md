# Cloud-Native CI/CD Pipeline with AWS Managed Services



This project demonstrates a production-grade, serverless deployment pipeline leveraging native AWS services to automate the entire lifecycle of a containerized Node.js (Express) microservice—from Git commit detection to build, containerization, registry storage, and orchestration.

---

## 🏗️ Architectural Overview

The diagram below illustrates the serverless, event-driven architecture of the deployment pipeline:

![CI/CD Pipeline Architecture](cicd-pipeline.jpeg)

```mermaid
graph TD
    A[Developer Push] -->|Git Push| B(GitHub Repository)
    B -->|Webhook Trigger| C[AWS CodePipeline]
    
    subgraph AWS Cloud Platform
        C -->|Stage 1: Source| B
        C -->|Stage 2: Build| D[AWS CodeBuild]
        
        subgraph Build Phase
            D -->|1. Authenticate| E[Amazon ECR]
            D -->|2. Build Docker Image| F[Docker Engine]
            D -->|3. Tag & Push Image| E
        end
        
        C -->|Stage 3: Deploy| G[Amazon ECS Cluster]
        
        subgraph Deployment Phase
            G -->|Launch Task Definition| H[ECS Service / Fargate]
            H -->|Pull Image| E
            H -->|Expose App| I[Application Load Balancer / Public IP]
        end
    end
    
    I -->|Public Access| J[End User]
```

---

## ⚡ Advanced Technical Advantages & Design Patterns

Unlike traditional CI/CD setups (e.g., self-hosted Jenkins or GitLab runners on persistent VMs), this native AWS architecture offers several enterprise advantages:

### 1. Fully Serverless & Zero-Admin Overhead
*   **AWS CodeBuild** spins up ephemeral, completely isolated environments for each build execution and destroys them immediately after. You pay only for the exact build duration (measured in seconds), eliminating idle compute costs.
*   **Amazon ECS with AWS Fargate** hosts the running containers in a serverless model. AWS manages the underlying EC2 instances, OS patching, and host security, letting you focus entirely on application logic.

### 2. Enterprise-Grade Security & IAM Least-Privilege
*   **No Hardcoded Credentials:** The pipeline relies entirely on AWS IAM Roles and Service Policies. AWS CodeBuild assumes an IAM Service Role with permission to authenticate against ECR and push images, avoiding the security risk of storing long-lived static AWS Access Keys in GitHub Secrets.
*   **VPC Isolation:** ECS tasks can run inside private subnets of a custom VPC, exposing them only via an Application Load Balancer (ALB) or secure API Gateway.

### 3. Container Optimization & Immutable Architecture
*   **Ultra-lightweight Base Image:** The application uses `node:18-alpine` as its parent image, resulting in a minimal file footprint (~170MB). This reduces container vulnerability surface area and accelerates image transfer speeds across the pipeline.
*   **Immutable Artifacts:** Every build compiles into a distinct container image stored in **Amazon ECR**. Using immutable image tags ensures that what is tested in staging is *exactly* what runs in production, eliminating "works on my machine" inconsistencies.

### 4. Zero-Downtime Rolling Deployments
*   During the deployment stage, **Amazon ECS** performs a rolling update. It spins up new container tasks, validates their health status using ECS Health Checks, redirects incoming traffic to the new instances, and only then terminates the legacy containers. This ensures 100% application availability during updates.

---

## 🛠️ Technology Stack & Core Configs

*   **Runtime Environment:** Node.js (v18 Alpine) & Express
*   **Containerization:** Docker
*   **Pipeline Orchestration:** AWS CodePipeline
*   **CI Build Engine:** AWS CodeBuild
*   **Container Registry:** Amazon ECR (Elastic Container Registry)
*   **Container Orchestrator:** Amazon ECS (Elastic Container Service)
*   **Version Control:** GitHub

### Core Codebase Configuration

<details>
<summary><b>🐳 Dockerfile (Optimized Container Build)</b></summary>

```dockerfile
FROM node:18-alpine

WORKDIR /app

# Install dependencies before copying source code to leverage Docker layer caching
COPY package.json ./
RUN npm install --production

# Copy remaining source code
COPY . .

EXPOSE 3000

CMD ["npm", "start"]
```
</details>

<details>
<summary><b>📋 buildspec.yml (CodeBuild Instructions)</b></summary>

```yaml
version: 0.2

phases:
  pre_build:
    commands:
      - echo "Logging in to Amazon ECR..."
      - aws --version
      - docker --version
      - aws ecr get-login-password --region ap-south-1 | docker login --username AWS --password-stdin <ACCOUNT_ID>.dkr.ecr.ap-south-1.amazonaws.com

  build:
    commands:
      - echo "Build started on `date`"
      - echo "Building the Docker image..."
      - docker build -t cicd-app .
      - docker tag cicd-app:latest <ACCOUNT_ID>.dkr.ecr.ap-south-1.amazonaws.com/cicd-app:latest

  post_build:
    commands:
      - echo "Pushing the Docker image to Amazon ECR..."
      - docker push <ACCOUNT_ID>.dkr.ecr.ap-south-1.amazonaws.com/cicd-app:latest
      - echo "Build and push completed successfully on `date`"
```
</details>

---

## 🚀 Step-by-Step Deployment & Configuration Walkthrough

### 1. ECR Repository Creation
Create the private Amazon ECR repository where the Docker images will reside:
```bash
aws ecr create-repository \
    --repository-name cicd-app \
    --region ap-south-1 \
    --image-scanning-configuration scanOnPush=true
```
*(Scanning on push ensures vulnerability assessments are automatically performed on code upload).*

### 2. CodeBuild Project Configuration
Setup an AWS CodeBuild project targeting your GitHub repository:
*   **Environment:** Managed Image (Ubuntu/Amazon Linux standard runtimes).
*   **Service Role:** Attach an IAM role containing the standard `AmazonEC2ContainerRegistryPowerUser` policy to allow CodeBuild to authenticate and push to your ECR registry.
*   **Buildspec File:** Points to the root `buildspec.yml` contained in this repository.

### 3. CodePipeline Setup
Construct a multi-stage pipeline via the AWS Management Console or AWS CloudFormation/CDK:
1.  **Source Stage:** Connect AWS CodePipeline to your GitHub repository using **AWS Codestar Connections**. Configure the pipeline to trigger on any commit to the `main` branch.
2.  **Build Stage:** Set the input artifact to the GitHub repository source and select the **AWS CodeBuild** project configured in Step 2.
3.  **Deploy Stage:** Configure deployment targets utilizing **Amazon ECS**. Specify your ECS Cluster Name and ECS Service Name. CodePipeline will automatically coordinate the container rollouts.

### 4. Verification and Health Checks
Once the deployment finishes, Amazon ECS runs health tests. The application can then be verified by querying the public IP or ALB DNS:
```bash
curl http://<your-ecs-public-ip>:3000/
# Expected Output: CI/CD Pipeline with AWS Native Services - SUCCESS
```

---

## 📈 Monitoring & Continuous Feedback Loop

The system integrates directly with **Amazon CloudWatch**:
*   **Build Logs:** Real-time stdout from Docker build stages are streamed directly to CloudWatch logs for easy debugging.
*   **Container Health:** ECS task metrics (CPU/Memory utilization) and application stdout are captured to analyze operational efficiency and scaling requirements.

---

> [!NOTE]  
> Designed and verified by **Ahammed Yusuf B**. This setup represents clean cloud infrastructure architecture adhering to the AWS Well-Architected Framework pillars of Security, Operational Excellence, and Reliability.
