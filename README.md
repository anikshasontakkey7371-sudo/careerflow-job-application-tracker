\# CareerFlow – Job Application Tracker



<p align="center">

&#x20; \*\*A smarter way to manage your job search.\*\*

</p>



CareerFlow is a full-stack Job Application Tracker designed to help job seekers organize applications, monitor hiring progress, manage professional contacts, and prepare for opportunities using resume and job-description analysis.



\## ✨ Features



\- \*\*Dashboard\*\* – Get an overview of your job search and application activity.

\- \*\*Application Management\*\* – Add, update, and organize job applications.

\- \*\*Hiring Pipeline\*\* – Track applications through different recruitment stages.

\- \*\*Company Management\*\* – Keep company information organized.

\- \*\*Task Management\*\* – Manage follow-ups, deadlines, and job-search activities.

\- \*\*Contact Management\*\* – Organize recruiters and professional connections.

\- \*\*Document Management\*\* – Keep job-search documents organized.

\- \*\*Resume \& JD Analyzer\*\* – Compare resume text with job descriptions and identify matching and missing keywords.

\- \*\*Analytics\*\* – Visualize application activity and career progress.

\- \*\*Settings\*\* – Manage application preferences and theme.



\## 🛠️ Technology Stack



| Layer | Technologies |

|---|---|

| Frontend | Next.js, React, TypeScript |

| Backend | NestJS, Node.js |

| Database | PostgreSQL, Prisma |

| Caching | Redis |

| NLP Service | Python |

| Infrastructure | Docker |

| Object Storage | MinIO |



\## 📁 Project Structure



```text

careerflow-job-application-tracker/

│

├── apps/

│   ├── web/          # Next.js frontend

│   ├── api/          # NestJS backend

│   └── nlp/          # Python NLP service

│

├── infra/            # Infrastructure configuration

├── .env.example      # Environment configuration template

├── .gitignore

├── package.json

└── README.md

```



\## 🚀 Getting Started



\### Prerequisites



Install the following before running the project:



\- Node.js and npm

\- Docker Desktop

\- Git

\- Python (for the NLP service)



\### Installation



1\. Clone the repository:



&#x20;  ```bash

&#x20;  git clone https://github.com/anikshasontakkey7371-sudo/careerflow-job-application-tracker.git

&#x20;  ```



2\. Enter the project directory:



&#x20;  ```bash

&#x20;  cd careerflow-job-application-tracker

&#x20;  ```



3\. Create your local environment configuration using `.env.example` as a reference. Add your own development credentials in `.env`. Never commit real secrets.



4\. Follow the Docker and application configuration in the `infra` and individual application folders to start the services.



\## 🖥️ Application Modules



| Module | Route |

|---|---|

| Dashboard | `/dashboard` |

| Applications | `/applications` |

| Pipeline | `/pipeline` |

| Companies | `/companies` |

| Tasks | `/tasks` |

| Contacts | `/contacts` |

| Documents | `/documents` |

| Analytics | `/analytics` |

| Resume Analyzer | `/analyzer` |

| Settings | `/settings` |



\## 🔐 Security



\- Environment files containing secrets should remain untracked.

\- Use your own secure credentials for local and production environments.

\- Do not publish API keys, passwords, or private tokens.



\## 🗺️ Future Improvements



\- Resume PDF upload and text extraction.

\- Advanced application analytics.

\- Email and calendar integrations.

\- Automated application reminders.

\- Enhanced resume analysis.



\## 👩‍💻 Author



\*\*CareerFlow Project\*\*



Built as a full-stack application development project.



\## 📄 License



No license has been specified yet.



